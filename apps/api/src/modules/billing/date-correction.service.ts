import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type {
  CorrectEnrollmentDatesInput,
  EnrollmentDatesInput,
  EnrollmentDatesResult,
} from '@lg/contracts';
import { type Database, enrollments, type Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { EnrollmentDatesService } from '../students/index.js';
import { BillingBalanceRepository } from './billing-balance.repository.js';
import { BillingRepository } from './billing.repository.js';
import type { ActiveEnrollmentInfo } from './billing.types.js';
import { ClosedMonthRepository } from './closed-month.repository.js';
import { DateCorrectionRepository } from './date-correction.repository.js';
import { DateRebillService, type MonthPlan } from './date-rebill.service.js';
import { transferChain } from './group-billing.repository.js';

/** Ko'rib chiqish: hamma yozuv bajariladi, natija olinadi va tranzaksiya qaytariladi. */
class PreviewRollback extends Error {
  constructor(readonly result: EnrollmentDatesResult) {
    super('PREVIEW');
  }
}

interface Money {
  months: Map<string, bigint>;
  debt: bigint;
  advance: bigint;
}

interface Moved {
  from: string[];
  to: string[];
}

const nextPeriod = (period: string) => {
  const [y, m] = period.split('-').map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};

function resultOf(before: Money, after: Money, repriced: boolean): EnrollmentDatesResult {
  const periods = [...new Set([...before.months.keys(), ...after.months.keys()])].sort();
  const months = periods.map((period) => ({
    period,
    before: (before.months.get(period) ?? 0n).toString(),
    after: (after.months.get(period) ?? 0n).toString(),
  }));
  return {
    months: months.filter((m) => m.before !== m.after),
    debt: { before: before.debt.toString(), after: after.debt.toString() },
    advance: { before: before.advance.toString(), after: after.advance.toString() },
    repriced,
  };
}

/**
 * T-536 (BR-51, FR-STU-3): kelgan va ketgan sanani istalgan payt tuzatish. Hisob
 * ochiq oylarda qayta yoziladi: farq — yangi ledger yozuvi, to'lov o'zgarmaydi (ortiqchasi avans).
 * Ko'rib chiqish va saqlash — aynan bir xil yo'l, farqi faqat oxirida qaytarilishi.
 */
@Injectable()
export class DateCorrectionService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(EnrollmentDatesService) private readonly dates: EnrollmentDatesService,
    @Inject(BillingRepository) private readonly repo: BillingRepository,
    @Inject(BillingBalanceRepository) private readonly balance: BillingBalanceRepository,
    @Inject(ClosedMonthRepository) private readonly closed: ClosedMonthRepository,
    @Inject(DateCorrectionRepository) private readonly money: DateCorrectionRepository,
    @Inject(DateRebillService) private readonly rebill: DateRebillService,
  ) {}

  async preview(id: string, input: EnrollmentDatesInput): Promise<EnrollmentDatesResult> {
    try {
      return await this.db.transaction(async (tx) => {
        const { result } = await this.run(tx, id, input);
        throw new PreviewRollback(result);
      });
    } catch (err) {
      if (err instanceof PreviewRollback) return err.result;
      throw err;
    }
  }

  async correct(
    ctx: AuditContext,
    id: string,
    { expected, ...input }: CorrectEnrollmentDatesInput,
  ): Promise<EnrollmentDatesResult> {
    return this.db.transaction(async (tx) => {
      const { result, changes, totals } = await this.run(tx, id, input);
      const shown = new Map(expected.map((m) => [m.period, m.after]));
      const same =
        result.months.every((m) => shown.get(m.period) === m.after) &&
        expected.every((m) => (totals.get(m.period) ?? 0n).toString() === m.after);
      if (!same) throw new AppException(HttpStatus.CONFLICT, 'DATES_CHANGED');
      const { months, debt, advance } = result;
      for (const c of changes)
        await this.audit.record(
          ctx,
          {
            action: 'enrollment.dates_corrected',
            entity: 'enrollment',
            entityId: c.id,
            before: c.before,
            after: { ...c.after, ...(c.id === id ? { months, debt, advance } : {}) },
          },
          tx,
        );
      return result;
    });
  }

  private async run(tx: Transaction, id: string, input: EnrollmentDatesInput) {
    const studentId = await this.studentOf(tx, id);
    // Oy yopish bilan bir vaqtda bo'lmasin; o'quvchi qulfidan oldin (deadlock yo'q).
    await this.closed.lock(tx, 'storno');
    await this.balance.lockStudent(tx, studentId);
    const chain = await transferChain(tx, id);
    const old = await this.members(tx, chain);
    const through = await this.closed.through(tx);
    const moved = this.moved(old, id, input);
    this.assertOpenMonth(moved.to, through);
    const before = await this.snapshot(tx, studentId);
    const periods = this.periods(moved, through);
    const plans = new Map<string, MonthPlan>();
    for (const p of periods) plans.set(p, await this.rebill.plan(tx, old, p));
    const changes = await this.dates.correct(tx, id, input, chain);
    const members = await this.members(tx, chain);
    let repriced = false;
    const emptied: string[] = [];
    for (const [period, plan] of plans) {
      const outcome = await this.rebill.apply(tx, members, period, plan);
      if (outcome.repriced) repriced = true;
      if (outcome.emptied) emptied.push(period);
    }
    await this.settle(tx, studentId, emptied);
    const after = await this.snapshot(tx, studentId);
    return { result: resultOf(before, after, repriced), changes, totals: after.months };
  }

  /** BR-12: ortiqcha taqsimot avansga, avans ochiq oylarga; bo'sh hisob — bekor. */
  private async settle(tx: Transaction, studentId: string, emptied: readonly string[]) {
    await this.balance.releaseOverpaid(tx, studentId);
    await this.balance.applyAdvance(tx, studentId);
    for (const period of emptied) {
      const invoice = await this.repo.findInvoiceByStudentAndPeriod(tx, studentId, period);
      if (invoice) await this.money.voidEmpty(tx, invoice.id);
    }
    await this.balance.refreshInvoiceStatuses(tx, studentId);
  }

  private async snapshot(tx: Transaction, studentId: string): Promise<Money> {
    const open = await this.balance.openLines(tx, studentId);
    return {
      months: await this.money.monthTotals(tx, studentId),
      debt: open.reduce((sum, l) => sum + l.outstanding, 0n),
      advance: await this.balance.availableAdvance(tx, studentId),
    };
  }

  private async studentOf(tx: Transaction, id: string): Promise<string> {
    const [e] = await tx
      .select({ studentId: enrollments.studentId })
      .from(enrollments)
      .where(eq(enrollments.id, id));
    if (!e) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    return e.studentId;
  }

  private async members(tx: Transaction, chain: readonly string[]) {
    const out: ActiveEnrollmentInfo[] = [];
    for (const id of chain) {
      const info = await this.repo.findEnrollmentInfo(tx, id);
      if (info) out.push(info);
    }
    return out;
  }

  /** O'zgargan sanalar: eskilari va yangilari. */
  private moved(
    members: readonly ActiveEnrollmentInfo[],
    id: string,
    input: EnrollmentDatesInput,
  ): Moved {
    const e = members.find((m) => m.enrollmentId === id);
    const pairs = [
      [e?.startDate ?? null, input.startDate],
      [e?.endDate ?? null, input.endDate],
    ].filter(([from, to]) => from !== to);
    const present = (dates: (string | null | undefined)[]) => dates.filter((d) => d != null);
    return { from: present(pairs.map((p) => p[0])), to: present(pairs.map((p) => p[1])) };
  }

  /** BR-39: yopilgan oy tegilmaydi — yangi sana unga tushsa to'xtatiladi. */
  private assertOpenMonth(dates: readonly string[], through: string | null): void {
    const period = dates.map((d) => d.slice(0, 7)).find((p) => through !== null && p <= through);
    if (period) throw new AppException(HttpStatus.CONFLICT, 'DATE_IN_CLOSED_MONTH', { period });
  }

  /** Sana o'zgarishi tegishi mumkin bo'lgan ochiq oylar: eng erta sanadan joriy oygacha. */
  private periods({ from, to }: Moved, through: string | null): string[] {
    const current = this.clock.today().slice(0, 7);
    const first = [...from, ...to].sort()[0];
    if (!first) return [];
    const out: string[] = [];
    let p = first.slice(0, 7);
    if (through !== null && p <= through) p = nextPeriod(through);
    for (; p <= current; p = nextPeriod(p)) out.push(p);
    return out;
  }
}
