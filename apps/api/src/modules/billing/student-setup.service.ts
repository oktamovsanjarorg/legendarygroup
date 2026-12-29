import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { StudentBillingSetupInput, StudentBillingSetupState } from '@lg/contracts';
import { type Database, enrollments, type Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import { eq, sql } from 'drizzle-orm';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { EnrollmentsService } from '../students/index.js';
import { SettingsService } from '../settings/index.js';
import { BillingBalanceRepository } from './billing-balance.repository.js';
import { ledgerFor } from './billing-generator.service.js';
import { EnrollmentBillingService } from './enrollment-billing.service.js';
import { BillingRepository } from './billing.repository.js';
import { firstBeforeTransfer } from './group-billing.repository.js';

type Debt = StudentBillingSetupInput['openingDebts'][number];

/**
 * T-145 Boshlang'ich holat: tizimga o'tishda o'quvchi kartochkasidan — haqiqiy kelgan sana va
 * tizimdan oldingi to'lanmagan oylar; so'ng joriy oy hisobi (BR-3 — kelgan sana bo'yicha).
 * To'lov keyin oddiy yo'l bilan: FIFO (BR-12) — avval eng eski qarz.
 */
@Injectable()
export class StudentBillingSetupService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(BillingRepository) private readonly repo: BillingRepository,
    @Inject(BillingBalanceRepository) private readonly balance: BillingBalanceRepository,
    @Inject(EnrollmentBillingService) private readonly billing: EnrollmentBillingService,
    @Inject(SettingsService) private readonly settings: SettingsService,
    @Inject(EnrollmentsService) private readonly enrollments: EnrollmentsService,
  ) {}

  async state(studentId: string): Promise<StudentBillingSetupState> {
    return { done: await this.isDone(this.db, studentId), period: this.clock.today().slice(0, 7) };
  }

  /**
   * Q-95 dan keyin joriy oy hisobi guruhga yozilganda darhol paydo bo'ladi — shuning uchun
   * "sozlangan" = sozlash bajarilgan (audit belgisi) yoki to'lov qilingan (tarix boshlangan).
   *
   * T-527: hamma to'lovi bekor qilingan (storno) bo'lsa — to'lov yo'qdek: kelgan sanani tuzatish
   * uchun yana ochiladi, storno'dan keyingi yangi sozlashgacha. Faqat tarixi toza bo'lsa — aks
   * holda qayta sozlash (`rebill`) qarzni takrorlardi yoki kechirilganini qaytarardi:
   * oldingi oy hisobi (kechirilgan — `void` ham), tugagan a'zolik (ko'chgan oy eski guruhda
   * hisoblangan, ketganniki 0 qilingan) yoki oylikdan boshqa qator (jarima) borda yopiq qoladi.
   */
  private async isDone(db: Database | Transaction, studentId: string): Promise<boolean> {
    const period = this.clock.today().slice(0, 7);
    const [row] = await db.execute<{ done: boolean }>(sql`
      WITH pays AS (
        SELECT count(*) AS n, max(p.created_at) AS last_at,
          coalesce(bool_or(p.reversal_of IS NULL AND NOT EXISTS (
            SELECT 1 FROM payments r WHERE r.reversal_of = p.id)), false) AS effective
        FROM payments p WHERE p.student_id = ${studentId}),
      mark AS (
        SELECT max(a.at) AS at FROM audit_logs a
        WHERE a.entity = 'student' AND a.action = 'billing.setup_done' AND a.entity_id = ${studentId})
      SELECT CASE
        WHEN pays.n = 0 THEN mark.at IS NOT NULL
        WHEN pays.effective THEN true
        WHEN mark.at IS NOT NULL AND mark.at >= pays.last_at THEN true
        ELSE EXISTS (SELECT 1 FROM invoices i
          WHERE i.student_id = ${studentId} AND i.period < ${period})
          OR EXISTS (SELECT 1 FROM enrollments e
            WHERE e.student_id = ${studentId} AND e.end_date IS NOT NULL)
          OR EXISTS (SELECT 1 FROM invoice_lines l JOIN invoices i ON i.id = l.invoice_id
            WHERE i.student_id = ${studentId} AND l.kind <> 'tuition')
      END AS done FROM pays, mark`);
    return row?.done ?? false;
  }

  async setup(
    ctx: AuditContext,
    studentId: string,
    input: StudentBillingSetupInput,
  ): Promise<StudentBillingSetupState> {
    const today = this.clock.today();
    const period = today.slice(0, 7);
    await this.db.transaction(async (tx) => {
      await this.balance.lockStudent(tx, studentId);
      if (await this.isDone(tx, studentId))
        throw new AppException(HttpStatus.CONFLICT, 'BILLING_ALREADY_SET');
      const own = new Set(
        (
          await tx
            .select({ id: enrollments.id })
            .from(enrollments)
            .where(eq(enrollments.studentId, studentId))
            .orderBy(enrollments.createdAt)
        ) // ko'chgan oy — eski guruhda (Q-103): u avval yoziladi
          .map((r) => r.id),
      );
      const ids = [...input.enrollments, ...input.openingDebts].map((x) => x.enrollmentId);
      if (ids.some((id) => !own.has(id))) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
      if (input.openingDebts.some((d) => d.period >= period))
        throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR', { field: 'period' });
      const moved = new Set<string | null>();
      for (const e of input.enrollments) moved.add(await this.correctStart(ctx, tx, e));
      for (const id of own) await this.billing.rebill(tx, id, moved.has(id));
      await this.openingInvoices(ctx, tx, studentId, input.openingDebts);
      const after = { period, openingDebts: input.openingDebts.length };
      await this.audit.record(
        ctx,
        { action: 'billing.setup_done', entity: 'student', entityId: studentId, after },
        tx,
      );
    });
    return this.state(studentId);
  }

  /**
   * T-531, ko'chgan o'quvchi: birinchi guruhga kelgandan kechikmagan sana — haqiqiy kelgan kun,
   * birinchi guruhga yoziladi (ko'chish kuni o'zgarmaydi); undan keyingisi — yangi guruhga kelgan
   * kun. Hali bo'lmagan ko'chirish surilmaydi: aks holda o'sha oy ikkala guruhda yozilardi (Q-103).
   * Qaytaradi — sanasi o'zgargan a'zolik.
   */
  private async correctStart(
    ctx: AuditContext,
    tx: Transaction,
    e: StudentBillingSetupInput['enrollments'][number],
  ): Promise<string | null> {
    const first = await firstBeforeTransfer(tx, e.enrollmentId);
    if (first) {
      const { startDate } = await this.enrollments.lock(tx, e.enrollmentId);
      if (startDate > this.clock.today()) return null;
    }
    const id = first && e.startDate <= first.startDate ? first.id : e.enrollmentId;
    const { changed } = await this.enrollments.correctStartDate(ctx, id, e.startDate, tx);
    return changed ? id : null;
  }

  /** Oy bo'yicha bitta invoice (student+period noyob); ledger — `invoice` yozuvlari. */
  private async openingInvoices(
    ctx: AuditContext,
    tx: Transaction,
    studentId: string,
    debts: readonly Debt[],
  ) {
    const byPeriod = new Map<string, Debt[]>();
    for (const d of debts) byPeriod.set(d.period, [...(byPeriod.get(d.period) ?? []), d]);
    for (const [period, items] of byPeriod) {
      const existing = await this.repo.findInvoiceByStudentAndPeriod(tx, studentId, period);
      // Jim o'tkazilmaydi: kiritilgan qarz yo'qolib, sozlash «bajarilgan» bo'lib qolardi
      if (existing && existing.status !== 'void')
        throw new AppException(HttpStatus.CONFLICT, 'OPENING_DEBT_PERIOD_EXISTS', { period });
      const lines = items.map((d) => ({
        enrollmentId: d.enrollmentId,
        amount: BigInt(d.amount),
        kind: 'tuition' as const,
        description: `Tizimdan oldingi qarz (${period})`,
      }));
      const total = lines.reduce((a, l) => a + l.amount, 0n);
      if (existing) await this.repo.addToInvoiceTotal(tx, existing.id, total);
      const invoice =
        existing ??
        (await this.repo.insertInvoice(tx, {
          studentId,
          period,
          dueDate: await this.settings.dueDateOf(period),
          total,
          status: 'open',
        }));
      const inserted = await this.repo.insertInvoiceLines(
        tx,
        lines.map((l) => ({ ...l, invoiceId: invoice.id })),
      );
      await this.repo.insertLedgerEntries(
        tx,
        ledgerFor(studentId, lines, inserted, invoice.createdAt),
      );
      await this.audit.record(
        ctx,
        {
          action: 'billing.opening_debt',
          entity: 'invoice',
          entityId: invoice.id,
          after: { studentId, period, total: total.toString() },
        },
        tx,
      );
    }
    await this.balance.applyAdvance(tx, studentId);
    await this.balance.refreshInvoiceStatuses(tx, studentId);
  }
}
