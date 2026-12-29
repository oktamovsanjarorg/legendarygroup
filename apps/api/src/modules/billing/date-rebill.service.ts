import { Inject, Injectable } from '@nestjs/common';
import type { NewLedgerEntryRow, Transaction } from '@lg/db';
import { type Clock, correctTuition, type TuitionLine } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { SettingsService } from '../settings/index.js';
import { ledgerFor } from './billing-generator.service.js';
import { BillingRepository } from './billing.repository.js';
import type { ActiveEnrollmentInfo } from './billing.types.js';
import { DateCorrectionRepository, type WrittenLine } from './date-correction.repository.js';
import { enrollmentLine } from './enrollment-line.js';
import { MonthCloseService } from './month-close.service.js';

/** `elsewhere` — shu kreditdan boshqa guruh qatorida allaqachon berilgani (T-539). */
interface PlannedLine extends TuitionLine {
  elsewhere: bigint;
}

/** Oyda qoida bo'yicha yozilishi kerak bo'lgan o'qish: a'zolik → narx va kredit. */
export type MonthPlan = Map<string, PlannedLine>;

export interface RebillOutcome {
  /** Eski summa boshqa narx/chegirmada yozilgan edi. */
  repriced: boolean;
  /** Shu oyda qator bo'shadi (hisobning o'zi ham bo'sh qolishi mumkin). */
  emptied: boolean;
}

interface MonthRef {
  period: string;
  start: string;
  end: string;
}

export const monthOf = (period: string): MonthRef => {
  const [y, m] = period.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { period, start: `${period}-01`, end: `${period}-${String(last).padStart(2, '0')}` };
};

const NONE: PlannedLine = { gross: 0n, credit: 0n, elsewhere: 0n };
const sum = (values: Iterable<bigint>) => [...values].reduce((a, b) => a + b, 0n);
const inMonth = (m: ActiveEnrollmentInfo, at: MonthRef) =>
  m.startDate <= at.end && (m.endDate === null || m.endDate >= at.start);

/** Kuchdagi qator. Ketgandan keyin bekor qilingani (0) — yozilmagandek: krediti ham kuchda emas. */
function effective(line: WrittenLine | undefined, rule: TuitionLine): TuitionLine {
  if (!line || (line.net === 0n && rule.gross === 0n)) return NONE;
  return { gross: line.net + line.credit, credit: line.credit };
}

/**
 * T-537: bitta oyni sana tuzatishdan oldingi va keyingi qoida bilan hisoblash, farqini yozish.
 * Narx generator bilan bitta joydan (`enrollmentLine`), kredit — oy yopilishidan (BR-5, BR-9).
 */
@Injectable()
export class DateRebillService {
  constructor(
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(BillingRepository) private readonly repo: BillingRepository,
    @Inject(DateCorrectionRepository) private readonly lines: DateCorrectionRepository,
    @Inject(MonthCloseService) private readonly monthClose: MonthCloseService,
    @Inject(SettingsService) private readonly settings: SettingsService,
  ) {}

  /** `members` — ko'chirish zanjiri, birinchisidan: ko'chgan oy faqat eski guruhda (BR-4, Q-103). */
  async plan(
    tx: Transaction,
    members: readonly ActiveEnrollmentInfo[],
    period: string,
  ): Promise<MonthPlan> {
    const written = await this.lines.linesOf(tx, period, members);
    const out: MonthPlan = new Map();
    for (const m of members) {
      const gross = await this.grossOf(m, period, written.get(m.enrollmentId));
      if (gross <= 0n) continue;
      const credit = await this.creditOf(tx, members, { period, payer: m });
      return out.set(m.enrollmentId, { gross, ...credit });
    }
    return out;
  }

  private async grossOf(m: ActiveEnrollmentInfo, period: string, line?: WrittenLine) {
    const at = monthOf(period);
    // To'xtatilgan guruhga yangi hisob yozilmaydi (Q-102); yozilib bo'lgan oy tuzatiladi.
    const paused = m.groupStatus === 'paused' && (line?.net ?? 0n) === 0n;
    if (paused || !inMonth(m, at)) return 0n;
    return (await enrollmentLine(this.repo, m, at)).amount;
  }

  /**
   * Zanjir krediti va undan boshqa guruhga o'tgani: oyda a'zolik bo'lmaganda generator kreditni
   * boshqa guruh qatoridan ayirgan (BR-5). Boshqalarning o'z haqidan ortig'i — shu zanjirniki.
   */
  private async creditOf(
    tx: Transaction,
    members: readonly ActiveEnrollmentInfo[],
    { period, payer }: { period: string; payer: ActiveEnrollmentInfo },
  ): Promise<Pick<PlannedLine, 'credit' | 'elsewhere'>> {
    const ids = new Set(members.map((m) => m.enrollmentId));
    const { studentId, enrollmentId } = payer;
    const others = await this.monthClose.creditsWritten(studentId, period, [...ids], tx);
    const billed = [enrollmentId, ...others.keys()];
    const all = await this.monthClose.adjustments(studentId, period, billed, tx);
    const due = (own: boolean) =>
      sum(all.filter((a) => ids.has(a.enrollmentId) === own).map((a) => a.credit));
    const over = sum(others.values()) - due(false);
    return { credit: due(true), elsewhere: over > 0n ? over : 0n };
  }

  /** Oyni yangi qoidaga keltiradi; `before` — `plan`ning tuzatishdan oldingi natijasi. */
  async apply(
    tx: Transaction,
    members: readonly ActiveEnrollmentInfo[],
    period: string,
    before: MonthPlan,
  ): Promise<RebillOutcome> {
    const after = await this.plan(tx, members, period);
    const written = await this.lines.linesOf(tx, period, members);
    const out: RebillOutcome = { repriced: false, emptied: false };
    for (const m of members) {
      const line = written.get(m.enrollmentId);
      const old = before.get(m.enrollmentId) ?? NONE;
      const now = effective(line, old);
      const full = await enrollmentLine(this.repo, { ...m, firstMonthFull: true }, monthOf(period));
      const rule = after.get(m.enrollmentId) ?? NONE;
      const next = correctTuition({
        written: now,
        before: old,
        after: rule,
        full: full.amount,
        elsewhere: rule.elsewhere,
      });
      if (next.gross === now.gross && next.credit === now.credit) continue;
      await this.write(tx, m, { period, line, next, description: full.description });
      if (next.repriced) out.repriced = true;
      if (next.gross === 0n) out.emptied = true;
    }
    return out;
  }

  /** T-145: joriy oy qatori yangi narxda, berilgan kredit saqlanadi (T-542). `false` — qator yo'q. */
  async reprice(
    tx: Transaction,
    m: ActiveEnrollmentInfo,
    period: string,
    price: { gross: bigint; description: string },
  ): Promise<boolean> {
    const line = (await this.lines.linesOf(tx, period, [m])).get(m.enrollmentId);
    if (!line) return false;
    const { gross, description } = price;
    const credit = line.credit < gross ? line.credit : gross;
    if (gross !== line.net + line.credit)
      await this.write(tx, m, { period, line, next: { gross, credit }, description });
    return true;
  }

  private async write(
    tx: Transaction,
    m: ActiveEnrollmentInfo,
    p: { period: string; line?: WrittenLine; next: TuitionLine; description: string },
  ): Promise<void> {
    const net = p.next.gross - p.next.credit;
    if (!p.line) return this.insert(tx, m, { ...p, net });
    const { line, next } = p;
    const note = next.credit > 0n ? `; kredit −${next.credit}` : '';
    const description = next.credit === line.credit ? line.description : `${p.description}${note}`;
    await this.repo.setLineAmount(tx, line.id, net, description);
    const invoice = await this.repo.findInvoiceByStudentAndPeriod(tx, m.studentId, p.period);
    if (!invoice) throw new Error('INVOICE_NOT_FOUND');
    await this.repo.addToInvoiceTotal(tx, invoice.id, net - line.net);
    // O'zgarmas jurnal: eski yozuv turadi, farq — yangi yozuv (narx va kredit alohida).
    const credit = line.credit - next.credit;
    const price = net - line.net - credit;
    const at = {
      studentId: m.studentId,
      refTable: 'invoice_lines',
      refId: line.id,
      occurredAt: this.clock.now(),
    };
    const entries: NewLedgerEntryRow[] = [
      { ...at, entryType: price > 0n ? 'invoice' : 'discount', amount: price },
      { ...at, entryType: 'credit', amount: credit },
    ];
    await this.repo.insertLedgerEntries(
      tx,
      entries.filter((e) => e.amount !== 0n),
    );
  }

  private async insert(
    tx: Transaction,
    m: ActiveEnrollmentInfo,
    p: { period: string; next: TuitionLine; description: string; net: bigint },
  ): Promise<void> {
    const { studentId, enrollmentId } = m;
    const today = this.clock.today();
    const due = await this.settings.dueDateOf(p.period);
    const invoice =
      (await this.repo.findInvoiceByStudentAndPeriod(tx, studentId, p.period)) ??
      (await this.repo.insertInvoice(tx, {
        studentId,
        period: p.period,
        dueDate: due < today ? today : due,
        total: 0n,
        status: 'open',
      }));
    await this.repo.addToInvoiceTotal(tx, invoice.id, p.net);
    const note = p.next.credit > 0n ? `; kredit −${p.next.credit}` : '';
    const line = {
      enrollmentId,
      amount: p.net,
      kind: 'tuition' as const,
      description: `${p.description}${note}`,
      credit: p.next.credit,
    };
    const { credit: _, ...row } = line;
    const inserted = await this.repo.insertInvoiceLines(tx, [{ ...row, invoiceId: invoice.id }]);
    await this.repo.insertLedgerEntries(
      tx,
      ledgerFor(studentId, [line], inserted, this.clock.now()),
    );
  }
}
