import { randomBytes } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Optional } from '@nestjs/common';
import type {
  CreatePaymentInput,
  PaymentDetail,
  PaymentListQueryInput,
  PublicReceipt,
} from '@lg/contracts';
import type { Database, PaymentRow, Transaction } from '@lg/db';
import { allocateFifo, type Clock } from '@lg/domain';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { EnvService } from '../../config/env.service.js';
import type { RequestUser } from '../auth/index.js';
import { StudentScopeService } from '../students/index.js';
import { TelegramOutbox } from '../telegram/index.js';
import { BillingBalanceRepository } from './billing-balance.repository.js';
import { BillingRepository } from './billing.repository.js';
import { notifyPaymentReceipt, type PaymentReceiptNotice } from './payment-notify.js';
import { receiptYear } from './receipt-year.js';
import { serializePayment } from './billing.serializer.js';
import { PaymentCoverageService } from './payment-coverage.service.js';

/** API body + `Idempotency-Key` sarlavhasi (BR-11, faqat sarlavhadan — interceptor ham ko'radi). */
export type CreatePaymentCommand = CreatePaymentInput & { idempotencyKey?: string };

interface PaymentTxParams {
  input: CreatePaymentCommand;
  userId: string;
  amount: bigint;
  paidAt: Date;
}

interface PaymentTxResult {
  payment: PaymentRow;
  receiptNumber: string;
  allocs: { paymentId: string; invoiceLineId: string; amount: bigint }[];
  advance: bigint;
  verifyToken: string;
}

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(BillingRepository) private readonly repo: BillingRepository,
    @Inject(BillingBalanceRepository) private readonly balance: BillingBalanceRepository,
    @Inject(StudentScopeService) private readonly studentScope: StudentScopeService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(EnvService) private readonly env: EnvService,
    @Inject(PaymentCoverageService) private readonly coverage: PaymentCoverageService,
    @Optional() @Inject(TelegramOutbox) private readonly telegramOutbox?: TelegramOutbox,
  ) {}

  private paidAt(value: string | undefined): Date {
    const now = this.clock.now();
    const at = value ? new Date(value) : now;
    if (at > now) throw new AppException(HttpStatus.BAD_REQUEST, 'PAYMENT_IN_FUTURE');
    return at;
  }

  private notifyReceipt(n: Omit<PaymentReceiptNotice, 'verifyUrl'> & { verifyToken: string }) {
    const { verifyToken, ...rest } = n;
    return notifyPaymentReceipt(this.db, this.telegramOutbox, {
      ...rest,
      verifyUrl: `${this.env.get('PUBLIC_APP_URL')}/verify/${verifyToken}`,
    });
  }

  /** Takroriy so'rov (Idempotency-Key, BR-11): o'sha to'lov; boshqa so'rov bilan bir xil kalit — 409. */
  private async replayIfDuplicate(
    user: RequestUser,
    input: CreatePaymentCommand,
  ): Promise<PaymentDetail | null> {
    if (!input.idempotencyKey) return null;
    {
      const existing = await this.repo.findPaymentByIdempotencyKey(input.idempotencyKey);
      // Takror — faqat aynan shu so'rov (shu xodim, o'quvchi, summa, usul). Boshqasi bilan bir xil
      // kalit — 409: eski to'lovni jim qaytarish "to'landi" degan yolg'on natija berardi.
      if (existing) {
        const same =
          existing.receivedBy === user.id &&
          existing.studentId === input.studentId &&
          existing.amount === BigInt(input.amount) &&
          existing.method === input.method;
        if (!same) throw new AppException(HttpStatus.CONFLICT, 'IDEMPOTENCY_CONFLICT');
        return this.getPaymentById(user, existing.id);
      }
    }
    return null;
  }

  async createPayment(
    ctx: AuditContext,
    user: RequestUser,
    input: CreatePaymentCommand,
  ): Promise<PaymentDetail> {
    await this.studentScope.assertVisible(user, input.studentId);
    const replay = await this.replayIfDuplicate(user, input);
    if (replay) return replay;
    const amount = BigInt(input.amount);
    const paidAt = this.paidAt(input.paidAt);

    const { payment, receiptNumber, allocs, advance, verifyToken } = await this.db.transaction(
      (tx) => this.executePaymentTx(tx, { input, userId: user.id, amount, paidAt }),
    );

    await this.audit.record(ctx, {
      action: 'payment.create',
      entity: 'payment',
      entityId: payment.id,
      after: {
        amount: input.amount,
        method: input.method,
        receiptNumber,
        allocationsCount: allocs.length,
        coversFrom: payment.coversFrom,
        coversUntil: payment.coversUntil,
      },
    });
    // O'tkazma cheki tasdiqlanganda ota-onaga o'z xabari boradi (BR-13) — bu yerda faqat kassa.
    const notified = input.submissionId
      ? null
      : await this.notifyReceipt({
          paymentId: payment.id,
          studentId: payment.studentId,
          amount,
          receiptNumber,
          verifyToken,
          cover: { from: payment.coversFrom, until: payment.coversUntil },
        });

    return {
      ...serializePayment(payment, receiptNumber, allocs, advance),
      ...(notified === null ? {} : { guardiansNotified: notified }),
    };
  }

  /**
   * T-195 (BR-40): xodim tuzatgan muddat yoki taklif (qulf ichida — oxirgi to'langan kun aniq).
   * Taklif bir kunga ham yetmasa — muddat yozilmaydi. T-527: summaga aniq mos kelmagan muddat
   * (bir oylik pulga bir yil) — 400, to'lov ham saqlanmaydi.
   */
  private async coverOf(tx: Transaction, p: PaymentTxParams) {
    if (p.input.coversFrom && p.input.coversUntil) {
      const written = { from: p.input.coversFrom, until: p.input.coversUntil };
      const { verdict, enoughUntil } = await this.coverage.fit(
        p.input.studentId,
        p.amount,
        written,
        tx,
      );
      if (verdict === 'impossible')
        throw new AppException(HttpStatus.BAD_REQUEST, 'COVERAGE_TOO_LONG', { enoughUntil });
      return written;
    }
    const s = await this.coverage.suggest(p.input.studentId, p.amount, tx);
    return s.until ? { from: s.from, until: s.until } : { from: null, until: null };
  }

  private async executePaymentTx(tx: Transaction, p: PaymentTxParams): Promise<PaymentTxResult> {
    await this.balance.lockStudent(tx, p.input.studentId);
    const cover = await this.coverOf(tx, p);
    const openLines = await this.balance.openLines(tx, p.input.studentId);
    const allocation = allocateFifo(
      p.amount,
      openLines.map((l) => ({ id: l.id, dueDate: l.dueDate, outstanding: l.outstanding })),
    );

    const paymentRow = await this.repo.insertPayment(tx, {
      studentId: p.input.studentId,
      amount: p.amount,
      method: p.input.method,
      paidAt: p.paidAt,
      receivedBy: p.userId,
      submissionId: p.input.submissionId,
      idempotencyKey: p.input.idempotencyKey,
      coversFrom: cover.from,
      coversUntil: cover.until,
    });

    const allocs = allocation.parts.map((part) => ({
      paymentId: paymentRow.id,
      invoiceLineId: part.id,
      amount: part.amount,
    }));
    await this.repo.insertPaymentAllocations(tx, allocs);
    await this.balance.refreshInvoiceStatuses(tx, p.input.studentId);

    await this.repo.insertLedgerEntries(tx, [
      {
        studentId: p.input.studentId,
        entryType: 'payment',
        amount: -p.amount,
        refTable: 'payments',
        refId: paymentRow.id,
        occurredAt: p.paidAt,
      },
    ]);

    const year = receiptYear(p.paidAt);
    const num = await this.repo.getNextReceiptNumber(tx, year);
    const verifyToken = randomBytes(16).toString('hex');
    await this.repo.insertReceipt(tx, { number: num, paymentId: paymentRow.id, verifyToken });

    return {
      payment: paymentRow,
      receiptNumber: num,
      allocs,
      advance: allocation.advance,
      verifyToken,
    };
  }

  async getPayments(user: RequestUser, query: PaymentListQueryInput): Promise<PaymentDetail[]> {
    if (query.studentId) await this.studentScope.assertVisible(user, query.studentId);
    else this.studentScope.assertUnrestricted(user);

    const rows = await this.repo.findPayments(query);
    const result: PaymentDetail[] = [];

    for (const row of rows) {
      const receipt = await this.repo.findReceiptByPaymentId(row.id);
      const allocs = await this.repo.findAllocationsByPaymentId(row.id);
      result.push(serializePayment(row, receipt?.number ?? null, allocs));
    }

    return result;
  }

  async getPaymentById(user: RequestUser, id: string): Promise<PaymentDetail> {
    const payment = await this.repo.findPaymentById(id);
    if (!payment) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');

    await this.studentScope.assertVisible(user, payment.studentId);
    const receipt = await this.repo.findReceiptByPaymentId(payment.id);
    const allocs = await this.repo.findAllocationsByPaymentId(payment.id);

    return serializePayment(payment, receipt?.number ?? null, allocs);
  }

  /**
   * Chek raqami ketma-ket (FR-PAY-8) — raqam bo'yicha ma'lumot/PDF faqat scope bilan:
   * ota-ona — o'z farzandi cheki; begona — 404. Ommaviy tekshirish — faqat QR token (PII'siz).
   */
  async assertReceiptVisible(user: RequestUser, number: string): Promise<void> {
    const receipt = await this.repo.findReceiptByNumber(number);
    const payment = receipt ? await this.repo.findPaymentById(receipt.paymentId) : null;
    if (!payment) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    await this.studentScope.assertVisible(user, payment.studentId);
  }

  async getPublicReceipt(number: string): Promise<PublicReceipt> {
    const receipt = await this.repo.findReceiptByNumber(number);
    if (!receipt) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');

    const payment = await this.repo.findPaymentById(receipt.paymentId);
    if (!payment) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');

    const status = await this.repo.isReceiptCancelled(receipt.id);

    return {
      number: receipt.number,
      amount: payment.amount.toString(),
      paidAt: payment.paidAt.toISOString(),
      method: payment.method,
      isCancelled: status.isCancelled,
      cancelReason: status.reason,
    };
  }
}
