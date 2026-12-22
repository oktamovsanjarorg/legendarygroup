import { invoiceLines, invoices, students, type Database, type Transaction } from '@lg/db';
import { addMonthsClamped, type Clock, monthEndYmd } from '@lg/domain';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { AuditContext, AuditService } from '../../common/audit/audit.service.js';
import type { BillingBalanceRepository } from './billing-balance.repository.js';
import type { BillingRepository } from './billing.repository.js';
import type { ClosedMonthRepository } from './closed-month.repository.js';
import { enrollmentLine } from './enrollment-line.js';
import type { PreparedLine } from './month-adjustments.js';

export interface ReopenInput {
  period: string;
  dueDate: string;
  /** Kelgan sanasidan qat'i nazar butun oy yoziladigan o'quvchi kodlari (qayta ro'yxatdan o'tgan). */
  fullMonthCodes: readonly number[];
  /** Hisob yozilmaydiganlar — egasi alohida hal qiladi (keyin «Eski qarz» orqali kiritiladi). */
  skipCodes: readonly number[];
}
export interface ReopenItem {
  studentId: string;
  code: number;
  line: PreparedLine;
}
interface ReopenDeps {
  db: Database;
  clock: Clock;
  repo: BillingRepository;
  balance: BillingBalanceRepository;
  closed: ClosedMonthRepository;
  audit: AuditService;
}
interface ReopenResult {
  studentCount: number;
  total: bigint;
  /** Avansdan shu zahoti yopilgan summa. */
  applied: bigint;
}

export const reopenTotal = (items: readonly ReopenItem[]): bigint =>
  items.reduce((sum, i) => sum + i.line.amount, 0n);

/**
 * T-525 (BR-39): xato bilan «noldan boshlangan» joriy oyni qayta ochish. Faqat hozir ham
 * o'qiyotganlarga shu oy hisobi yoziladi: kechirilgan qator teskari `write_off` yozuvi bilan
 * tiklanadi, hisobi yo'qlarga yangi qator. Oldingi oylar kechirilganicha qoladi; avans shu
 * zahoti qo'llanadi (BR-12). Bitta tranzaksiya: yo hammasi, yo hech narsa.
 */
export class MonthReopenService {
  constructor(private readonly d: ReopenDeps) {}

  async plan(input: ReopenInput): Promise<ReopenItem[]> {
    await this.assertReopenable(input, this.d.db);
    const start = `${input.period}-01`;
    const month = { start, end: monthEndYmd(input.period), period: input.period };
    const today = this.d.clock.today();
    const active = (await this.d.repo.findActiveEnrollmentsForMonth(start, month.end)).filter(
      (e) => e.endDate === null || e.endDate > today,
    );
    const codes = await this.studentCodes(active.map((e) => e.studentId));
    const listed = [...input.fullMonthCodes, ...input.skipCodes];
    const unknown = listed.filter((c) => ![...codes.values()].includes(c));
    if (unknown.length > 0) throw new Error(`Faol o'quvchi emas: ${unknown.join(', ')}`);

    const billed = await this.billedLines(this.d.db, input.period);
    const items: ReopenItem[] = [];
    for (const e of active) {
      const code = codes.get(e.studentId);
      if (code === undefined || input.skipCodes.includes(code)) continue;
      if (billed.has(e.enrollmentId)) continue;
      const full = input.fullMonthCodes.includes(code);
      const line = await enrollmentLine(this.d.repo, full ? { ...e, startDate: start } : e, month);
      if (line.amount > 0n) items.push({ studentId: e.studentId, code, line });
    }
    return items.sort((a, b) => a.code - b.code);
  }

  async apply(
    input: ReopenInput,
    confirm: { expectedTotal: string; reason: string },
    ctx: AuditContext,
  ): Promise<ReopenResult> {
    const items = await this.plan(input);
    const total = reopenTotal(items);
    if (total.toString() !== confirm.expectedTotal) throw new Error('REOPEN_CHANGED');
    const ids = [...new Set(items.map((i) => i.studentId))].sort();
    return this.d.db.transaction(async (tx) => {
      for (const id of ids) await this.d.balance.lockStudent(tx, id);
      // Reja qulfdan oldin tuzilgan: orada boshqa hisob yozilgan yoki oy ochilgan bo'lsa — to'xtaydi.
      await this.assertReopenable(input, tx);
      const billed = await this.billedLines(tx, input.period);
      if (items.some((i) => billed.has(i.line.enrollmentId))) throw new Error('REOPEN_CHANGED');

      for (const item of items) await this.writeItem(tx, item, input, ctx);
      let applied = 0n;
      for (const id of ids) {
        applied += await this.d.balance.applyAdvance(tx, id);
        await this.d.balance.refreshInvoiceStatuses(tx, id);
      }
      await this.d.audit.record(
        ctx,
        {
          action: 'billing.month.reopen',
          entity: 'invoice_period',
          before: { closedThrough: input.period },
          after: {
            period: input.period,
            closedThrough: addMonthsClamped(`${input.period}-01`, -1).slice(0, 7),
            studentCount: ids.length,
            total: total.toString(),
            skippedCodes: input.skipCodes,
            reason: confirm.reason,
          },
        },
        tx,
      );
      return { studentCount: ids.length, total, applied };
    });
  }

  private async writeItem(
    tx: Transaction,
    { studentId, line }: ReopenItem,
    { period, dueDate }: ReopenInput,
    ctx: AuditContext,
  ): Promise<void> {
    const { repo } = this.d;
    const existing = await repo.findInvoiceByStudentAndPeriod(tx, studentId, period);
    const invoice =
      existing ??
      (await repo.insertInvoice(tx, { studentId, period, dueDate, total: 0n, status: 'open' }));
    if (existing) await tx.update(invoices).set({ dueDate }).where(eq(invoices.id, existing.id));

    const old = await repo.findEnrollmentLine(tx, invoice.id, line.enrollmentId);
    let lineId = old?.id;
    if (old) await repo.setLineAmount(tx, old.id, line.amount, line.description);
    else {
      const [created] = await repo.insertInvoiceLines(tx, [
        {
          invoiceId: invoice.id,
          enrollmentId: line.enrollmentId,
          kind: line.kind,
          amount: line.amount,
          description: line.description,
        },
      ]);
      lineId = created?.id;
    }
    if (!lineId) throw new Error('INVOICE_LINE_CREATE_FAILED');
    await repo.addToInvoiceTotal(tx, invoice.id, line.amount);
    await repo.insertLedgerEntries(tx, [
      {
        studentId,
        entryType: old ? 'write_off' : 'invoice',
        amount: line.amount,
        refTable: 'invoice_lines',
        refId: lineId,
        occurredAt: this.d.clock.now(),
      },
    ]);
    await this.d.audit.record(
      ctx,
      {
        action: 'billing.month.rebill',
        entity: 'student',
        entityId: studentId,
        after: { period, amount: line.amount.toString(), dueDate, restored: old !== null },
      },
      tx,
    );
  }

  /** Faqat joriy oy va u yopilgan oxirgi oy bo'lsa: keyingi oy boshlangach avans u yerga ketgan. */
  private async assertReopenable(input: ReopenInput, client: Database | Transaction) {
    const today = this.d.clock.today();
    if (input.period !== today.slice(0, 7)) throw new Error('REOPEN_NOT_CURRENT_MONTH');
    if (input.dueDate < today) throw new Error('REOPEN_DUE_DATE_PAST');
    if ((await this.d.closed.through(client)) !== input.period)
      throw new Error('REOPEN_MONTH_NOT_CLOSED');
  }

  /** Arxivdagilar kirmaydi. */
  private async studentCodes(ids: string[]): Promise<Map<string, number>> {
    if (ids.length === 0) return new Map();
    const rows = await this.d.db
      .select({ id: students.id, code: students.code })
      .from(students)
      .where(and(inArray(students.id, ids), isNull(students.archivedAt)));
    return new Map(rows.map((r) => [r.id, r.code]));
  }

  /** Shu oyda summasi bor qatorlar a'zoliklari (kechirilgan qator — 0, kirmaydi). */
  private async billedLines(client: Database | Transaction, period: string) {
    const rows = await client
      .select({ enrollmentId: invoiceLines.enrollmentId, amount: invoiceLines.amount })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .where(eq(invoices.period, period));
    return new Set(rows.filter((r) => r.amount > 0n).map((r) => r.enrollmentId));
  }
}
