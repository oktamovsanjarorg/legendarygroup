import type { Database } from '@lg/db';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type {
  GenerateInvoicesInput,
  Invoice,
  InvoiceListQueryInput,
  InvoiceWithLines,
  LedgerEntry,
  LedgerListQueryInput,
  StudentLedgerSummary,
} from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { OutboxService } from '../outbox/index.js';
import { StudentScopeService } from '../students/index.js';
import { BillingGeneratorService, type GenerateResult } from './billing-generator.service.js';
import { FIRST_MONTH_CONSUMER } from './enrollment-billing.service.js';
import { BillingRepository } from './billing.repository.js';
import { PaymentCoverageService } from './payment-coverage.service.js';
import {
  serializeInvoice,
  serializeLedgerEntry,
  serializeStudentLedgerSummary,
} from './billing.serializer.js';

/** Hisob odatda 1–2 soniyada yoziladi; undan uzoq kutilsa — ekran «hisoblanmoqda»da qolib ketmasin. */
const PENDING_WINDOW_MS = 10 * 60_000;

import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { findLinePaid } from './line-paid.js';
@Injectable()
export class BillingService {
  constructor(
    @Inject(BillingRepository) private readonly repo: BillingRepository,
    @Inject(BillingGeneratorService) private readonly generator: BillingGeneratorService,
    @Inject(StudentScopeService) private readonly studentScope: StudentScopeService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(PaymentCoverageService) private readonly coverage: PaymentCoverageService,
    @Inject(DB_TOKEN) private readonly db: Database,
  ) {}

  async getInvoices(user: RequestUser, query: InvoiceListQueryInput): Promise<Invoice[]> {
    if (query.studentId) await this.studentScope.assertVisible(user, query.studentId);
    else this.studentScope.assertUnrestricted(user);

    const rows = await this.repo.findInvoices(query);
    return rows.map((r) => serializeInvoice(r) as Invoice);
  }

  async getInvoiceById(user: RequestUser, id: string): Promise<InvoiceWithLines> {
    const row = await this.repo.findInvoiceById(id);
    if (!row) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');

    await this.studentScope.assertVisible(user, row.studentId);
    const lines = await this.repo.findInvoiceLines(id);

    const invoice = serializeInvoice(row, lines) as InvoiceWithLines;
    const paid = await findLinePaid(this.db, id);
    return {
      ...invoice,
      lines: invoice.lines.map((l) => ({ ...l, paid: paid.get(l.id) ?? '0' })),
    };
  }

  async getStudentLedger(
    user: RequestUser,
    studentId: string,
    query: LedgerListQueryInput,
  ): Promise<LedgerEntry[]> {
    await this.studentScope.assertVisible(user, studentId);
    const rows = await this.repo.findStudentLedger(studentId, query);
    return rows.map(serializeLedgerEntry);
  }

  /** Faqat balans (qarz — manfiy): ota-ona «Asosiy» ekraniga oylar holati kerak emas. */
  async getStudentBalance(user: RequestUser, studentId: string): Promise<bigint> {
    await this.studentScope.assertVisible(user, studentId);
    return -(await this.repo.calculateStudentLedgerTotal(studentId));
  }

  async getStudentLedgerSummary(
    user: RequestUser,
    studentId: string,
  ): Promise<StudentLedgerSummary> {
    await this.studentScope.assertVisible(user, studentId);
    const total = await this.repo.calculateStudentLedgerTotal(studentId);
    const billingPending = await this.outbox.isPending({
      type: 'EnrollmentCreated',
      consumer: FIRST_MONTH_CONSUMER,
      key: 'studentId',
      value: studentId,
      since: new Date(this.clock.now().getTime() - PENDING_WINDOW_MS),
    });
    const paidMonths = await this.coverage.paidMonths(studentId);
    return serializeStudentLedgerSummary(studentId, total, { billingPending, paidMonths });
  }

  async generateInvoices(ctx: AuditContext, input: GenerateInvoicesInput): Promise<GenerateResult> {
    // BR-2: kelajak oy — hali yopilmagan oydan oldin hisob yozilmaydi.
    if (input.period > this.clock.today().slice(0, 7))
      throw new AppException(HttpStatus.BAD_REQUEST, 'PERIOD_IN_FUTURE');
    const result = await this.generator.generateMonthlyInvoices(input.period, input.dueDate);

    await this.audit.record(ctx, {
      action: 'billing.invoices_generate',
      entity: 'billing',
      entityId: input.period,
      after: {
        period: result.period,
        invoicesCreated: result.invoicesCreated,
        linesCreated: result.linesCreated,
        totalAmount: result.totalAmount,
      },
    });

    return result;
  }
}
