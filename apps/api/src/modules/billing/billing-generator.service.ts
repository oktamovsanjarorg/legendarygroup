import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Database, NewLedgerEntryRow, Transaction } from '@lg/db';
import { applyDiscounts, calculateMidMonthEnrollmentPrice, type Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { SettingsService } from '../settings/index.js';
import { BillingBalanceRepository } from './billing-balance.repository.js';
import { BillingRepository } from './billing.repository.js';
import { ClosedMonthRepository } from './closed-month.repository.js';
import type { ActiveEnrollmentInfo } from './billing.types.js';
import { applyAdjustments, type PreparedLine } from './month-adjustments.js';
import { MonthCloseService } from './month-close.service.js';

export interface GenerateResult {
  period: string;
  invoicesCreated: number;
  linesCreated: number;
  totalAmount: string;
}

/** Ledger: o'qish — `invoice` (+brutto) va kredit bo'lsa `credit` (−kredit); jarima — `penalty`. */
export function ledgerFor(
  studentId: string,
  lines: readonly PreparedLine[],
  inserted: readonly { id: string; amount: bigint; kind: string }[],
  occurredAt: Date,
): NewLedgerEntryRow[] {
  return inserted.flatMap((line, i) => {
    const credit = lines[i]?.credit ?? 0n;
    const at = { studentId, refTable: 'invoice_lines', refId: line.id, occurredAt };
    const entryType = line.kind === 'penalty' ? ('penalty' as const) : ('invoice' as const);
    const main = { ...at, entryType, amount: line.amount + credit };
    return credit > 0n ? [main, { ...at, entryType: 'credit' as const, amount: -credit }] : [main];
  });
}

@Injectable()
export class BillingGeneratorService {
  private readonly logger = new Logger(BillingGeneratorService.name);

  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(BillingRepository) private readonly repo: BillingRepository,
    @Inject(BillingBalanceRepository) private readonly balance: BillingBalanceRepository,
    @Inject(MonthCloseService) private readonly monthClose: MonthCloseService,
    @Inject(SettingsService) private readonly settings: SettingsService,
    @Inject(ClosedMonthRepository) private readonly closed: ClosedMonthRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async generateMonthlyInvoices(period: string, customDueDate?: string): Promise<GenerateResult> {
    // BR-39 (T-233): hisobdan chiqarilgan oyga hisob yozilmaydi.
    if (await this.closed.isClosed(period))
      return { period, invoicesCreated: 0, linesCreated: 0, totalAmount: '0' };
    const { monthStart, monthEnd } = this.calculateMonthDates(period);
    const dueDate = customDueDate ?? (await this.settings.dueDateOf(period));

    const enrollmentsList = await this.repo.findActiveEnrollmentsForMonth(monthStart, monthEnd);
    const studentLinesMap = await this.prepareLinesByStudent(
      enrollmentsList,
      monthStart,
      monthEnd,
      period,
    );
    // BR-2 1-qadam: o'tgan oy yopiladi (kredit, jarima). Xato bo'lsa — 2-qadam (invoice) yo'q.
    const billed = await this.repo.billedEnrollments(period);
    for (const [studentId, lines] of studentLinesMap) {
      const done = billed.get(studentId);
      const missing = done ? lines.filter((l) => !done.has(l.enrollmentId)) : lines;
      const scope = done ? 'own' : 'student';
      if (missing.length === 0) studentLinesMap.delete(studentId);
      else studentLinesMap.set(studentId, await this.adjusted(studentId, period, missing, scope));
    }

    return this.persistInvoices(period, dueDate, studentLinesMap);
  }

  /**
   * BR-2: o'tgan oy (yoki to'xtatishdan oldingi oxirgi oy, Q-102) tuzatishlari bilan. `own` — oy
   * hisobi allaqachon bor: boshqa a'zoliklar krediti/jarimasi unda qo'llangan, ikkinchi marta yo'q.
   */
  async adjusted(
    studentId: string,
    period: string,
    lines: PreparedLine[],
    scope: 'student' | 'own' = 'student',
  ) {
    const ids = lines.map((l) => l.enrollmentId);
    const all = await this.monthClose.adjustments(studentId, period, ids);
    const adj = scope === 'own' ? all.filter((a) => ids.includes(a.enrollmentId)) : all;
    return applyAdjustments(lines, adj);
  }

  private calculateMonthDates(period: string) {
    const [yearStr, monthStr] = period.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const monthStart = `${period}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const monthEnd = `${period}-${String(lastDay).padStart(2, '0')}`;
    return { monthStart, monthEnd };
  }

  private async prepareLinesByStudent(
    enrollmentsList: ActiveEnrollmentInfo[],
    monthStart: string,
    monthEnd: string,
    period: string,
  ): Promise<Map<string, PreparedLine[]>> {
    const studentLinesMap = new Map<string, PreparedLine[]>();

    for (const enrollment of enrollmentsList) {
      const line = await this.calculateEnrollmentLine(enrollment, monthStart, monthEnd, period);
      const existing = studentLinesMap.get(enrollment.studentId) ?? [];
      existing.push(line);
      studentLinesMap.set(enrollment.studentId, existing);
    }

    return studentLinesMap;
  }

  /** BR-3 (kelgan sana bo'yicha) va doimiy chegirma; Q-95 handler ham ishlatadi. */
  async calculateEnrollmentLine(
    enrollment: ActiveEnrollmentInfo,
    monthStart: string,
    monthEnd: string,
    period: string,
  ): Promise<PreparedLine> {
    let amount = enrollment.monthlyPrice;

    if (enrollment.startDate > monthStart) {
      const totalLessons = await this.repo.countPlannedLessons(
        enrollment.groupId,
        monthStart,
        monthEnd,
      );
      const remainingLessons = await this.repo.countPlannedLessons(
        enrollment.groupId,
        enrollment.startDate,
        monthEnd,
      );
      if (totalLessons > 0) {
        amount = calculateMidMonthEnrollmentPrice(
          enrollment.monthlyPrice,
          remainingLessons,
          totalLessons,
        );
      }
    }

    if (enrollment.discountPercent && enrollment.discountPercent > 0) {
      amount = applyDiscounts(amount, [
        { type: 'percent', percent: enrollment.discountPercent },
      ]).netPrice;
    }

    return {
      enrollmentId: enrollment.enrollmentId,
      amount,
      description: `${enrollment.groupName} oylik toʻlovi (${period})`,
      kind: 'tuition',
    };
  }

  private async persistInvoices(
    period: string,
    dueDate: string,
    studentLinesMap: Map<string, PreparedLine[]>,
  ): Promise<GenerateResult> {
    let invoicesCreated = 0;
    let linesCreated = 0;
    let totalAmount = 0n;

    await this.db.transaction(async (tx) => {
      for (const [studentId, lines] of studentLinesMap) {
        const saved = await this.persistStudent(tx, { studentId, period, dueDate }, lines);
        if (!saved) continue;
        if (saved.created) invoicesCreated++;
        linesCreated += saved.lines;
        totalAmount += saved.total;
      }
    });

    this.logger.log(
      `Invoicelar generatsiya qilindi: davr=${period}, soni=${invoicesCreated}, qatorlar=${linesCreated}, jami=${totalAmount}`,
    );

    return {
      period,
      invoicesCreated,
      linesCreated,
      totalAmount: totalAmount.toString(),
    };
  }

  /** Yangi hisob; hisob bor bo'lsa (BR-6) — faqat unda yo'q a'zoliklar qatori. Takror — `null`. */
  private async persistStudent(
    tx: Transaction,
    at: { studentId: string; period: string; dueDate: string },
    planned: readonly PreparedLine[],
  ): Promise<{ created: boolean; lines: number; total: bigint } | null> {
    const { studentId } = at;
    await this.balance.lockStudent(tx, studentId);
    const existing = await this.repo.findInvoiceByStudentAndPeriod(tx, studentId, at.period);
    const lines: PreparedLine[] = [];
    for (const l of planned)
      if (!existing || !(await this.repo.findEnrollmentLine(tx, existing.id, l.enrollmentId)))
        lines.push(l);
    if (lines.length === 0) return null;

    const total = lines.reduce((acc, l) => acc + l.amount, 0n);
    if (existing) await this.repo.addToInvoiceTotal(tx, existing.id, total);
    const invoice =
      existing ?? (await this.repo.insertInvoice(tx, { ...at, total, status: 'open' }));
    const inserted = await this.repo.insertInvoiceLines(
      tx,
      lines.map((l) => ({
        invoiceId: invoice.id,
        enrollmentId: l.enrollmentId,
        kind: l.kind,
        amount: l.amount,
        description: l.description,
      })),
    );
    const occurredAt = existing ? this.clock.now() : invoice.createdAt;
    await this.repo.insertLedgerEntries(tx, ledgerFor(studentId, lines, inserted, occurredAt));
    // BR-12: oldindan to'langan avans yangi qatorlarga darhol qo'llanadi.
    await this.balance.applyAdvance(tx, studentId);
    await this.balance.refreshInvoiceStatuses(tx, studentId);
    return { created: !existing, lines: inserted.length, total };
  }
}
