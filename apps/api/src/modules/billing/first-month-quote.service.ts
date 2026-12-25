import type { FirstMonthQueryInput, FirstMonthQuote } from '@lg/contracts';
import { type Database, groups } from '@lg/db';
import { calculateMidMonthEnrollmentPrice, type Clock } from '@lg/domain';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { BillingRepository } from './billing.repository.js';
import { ClosedMonthRepository } from './closed-month.repository.js';

const monthEndOf = (period: string): string => {
  const [y, m] = period.split('-').map(Number) as [number, number];
  return `${period}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
};

/**
 * T-134: BR-3 — generator (`calculateEnrollmentLine`) bilan bir xil hisob: kelgan kundan oy
 * oxirigacha rejalashtirilgan darslar / oydagi jami; dars yo'q bo'lsa — to'liq narx. Yopiq oy
 * (BR-39) — 0. T-532: `askFullMonth` — ikki summa farq qilsa va shu oy hisobi hozir yoziladigan
 * bo'lsa (joriy, yopilmagan oy, guruh to'xtatilmagan) xodimdan so'raladi.
 */
@Injectable()
export class FirstMonthQuoteService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(BillingRepository) private readonly repo: BillingRepository,
    @Inject(ClosedMonthRepository) private readonly closed: ClosedMonthRepository,
  ) {}

  async quote(q: FirstMonthQueryInput): Promise<FirstMonthQuote> {
    const [group] = await this.db
      .select({ price: groups.monthlyPrice, status: groups.status })
      .from(groups)
      .where(eq(groups.id, q.groupId));
    if (!group) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    const period = q.startDate.slice(0, 7);
    const monthStart = `${period}-01`;
    const monthEnd = monthEndOf(period);
    const total = await this.repo.countPlannedLessons(q.groupId, monthStart, monthEnd);
    const left =
      q.startDate > monthStart
        ? await this.repo.countPlannedLessons(q.groupId, q.startDate, monthEnd)
        : total;
    const closed = await this.closed.isClosed(period);
    const price =
      q.startDate > monthStart && total > 0
        ? calculateMidMonthEnrollmentPrice(group.price, left, total)
        : group.price;
    return {
      period,
      monthlyPrice: group.price.toString(),
      amount: closed ? '0' : price.toString(),
      lessonsLeft: left,
      lessonsTotal: total,
      askFullMonth:
        period === this.clock.today().slice(0, 7) &&
        !closed &&
        group.status !== 'paused' &&
        left < total &&
        price < group.price,
    };
  }
}
