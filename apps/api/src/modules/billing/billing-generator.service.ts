import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Database, NewLedgerEntryRow, Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { SettingsService } from '../settings/index.js';
import { BillingBalanceRepository } from './billing-balance.repository.js';
import { BillingRepository } from './billing.repository.js';
import { ClosedMonthRepository } from './closed-month.repository.js';
import type { ActiveEnrollmentInfo } from './billing.types.js';
import { enrollmentLine } from './enrollment-line.js';
import { applyAdjustments, type PreparedLine } from './month-adjustments.js';
import { MonthCloseService } from './month-close.service.js';

export interface GenerateResult {
  period: string;
  invoicesCreated: number;
  linesCreated: number;
  totalAmount: string;
}

/** Hisob oyi: `YYYY-MM` va uning birinchi/oxirgi kuni. */
interface BillingMonth {
  period: string;
  start: string;
  end: string;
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

    const month = { start: monthStart, end: monthEnd, period };
    const active = await this.repo.findActiveEnrollmentsForMonth(monthStart, monthEnd);
    const billed = await this.repo.billedEnrollments(period);
    const pending = active.filter((e) => !billed.get(e.studentId)?.has(e.enrollmentId));
    const students = [...new Set(pending.map((e) => e.studentId))];
    return this.persistInvoices(month, dueDate, { students, billed });
  }

  /**
   * Yoziladigan qatorlar — o'quvchi qulfi ostida o'qiladi: ro'yxat olingandan keyin guruhdan chiqqan
   * yoki chegirmasi o'zgargan o'quvchiga eski holat bo'yicha yozilmaydi. BR-2 1-qadam shu yerda:
   * o'tgan oy yopiladi (kredit, jarima); xato bo'lsa — tranzaksiya qaytadi, hech kimga hisob yo'q.
   */
  private async plan(
    tx: Transaction,
    studentId: string,
    month: BillingMonth,
    done: ReadonlySet<string> | undefined,
  ): Promise<PreparedLine[]> {
    const one = { studentId, tx };
    const active = await this.repo.findActiveEnrollmentsForMonth(month.start, month.end, one);
    const lines: PreparedLine[] = [];
    for (const e of active)
      if (!done?.has(e.enrollmentId)) lines.push(await enrollmentLine(this.repo, e, month));
    if (lines.length === 0) return [];
    const scope = done ? 'own' : 'student';
    return this.adjusted(studentId, month.period, lines, { scope, tx });
  }

  /**
   * BR-2: o'tgan oy (yoki to'xtatishdan oldingi oxirgi oy, Q-102) tuzatishlari bilan. `own` — oy
   * hisobi allaqachon bor: boshqa a'zoliklar krediti/jarimasi unda qo'llangan, ikkinchi marta yo'q;
   * shu a'zoliklarniki ham boshqa qatorda berilgan bo'lsa — faqat qolgani (T-542).
   */
  async adjusted(
    studentId: string,
    period: string,
    lines: PreparedLine[],
    { scope, tx }: { scope: 'student' | 'own'; tx?: Transaction },
  ) {
    const ids = lines.map((l) => l.enrollmentId);
    const all = await this.monthClose.unspent(studentId, period, ids, tx);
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

  /** BR-3 (kelgan sana bo'yicha) va doimiy chegirma; Q-95 handler ham ishlatadi. */
  async calculateEnrollmentLine(
    enrollment: ActiveEnrollmentInfo,
    monthStart: string,
    monthEnd: string,
    period: string,
  ): Promise<PreparedLine> {
    return enrollmentLine(this.repo, enrollment, { start: monthStart, end: monthEnd, period });
  }

  private async persistInvoices(
    month: BillingMonth,
    dueDate: string,
    of: { students: readonly string[]; billed: ReadonlyMap<string, ReadonlySet<string>> },
  ): Promise<GenerateResult> {
    const { period } = month;
    let invoicesCreated = 0;
    let linesCreated = 0;
    let totalAmount = 0n;

    await this.db.transaction(async (tx) => {
      for (const studentId of of.students) {
        await this.balance.lockStudent(tx, studentId);
        const lines = await this.plan(tx, studentId, month, of.billed.get(studentId));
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
