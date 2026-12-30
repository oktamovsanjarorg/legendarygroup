import type { DiscountPreview, DiscountPreviewQueryInput } from '@lg/contracts';
import { type Database, enrollments, groups, invoiceLines, invoices } from '@lg/db';
import { applyDiscounts, type Clock } from '@lg/domain';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { and, eq, gte } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';

/** Generator (`enrollmentLine`) bilan bir xil yaxlitlash. */
const priced = (price: bigint, percent: number): bigint =>
  percent > 0 ? applyDiscounts(price, [{ type: 'percent', percent }]).netPrice : price;

const nextPeriod = (period: string): string => {
  const [y, m] = period.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
};

@Injectable()
export class DiscountPreviewService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async preview(q: DiscountPreviewQueryInput): Promise<DiscountPreview> {
    const [e] = await this.db
      .select({ percent: enrollments.discountPercent, price: groups.monthlyPrice })
      .from(enrollments)
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(eq(enrollments.id, q.enrollmentId));
    if (!e) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    const current = this.clock.today().slice(0, 7);
    const billed = await this.db
      .select({ period: invoices.period, amount: invoiceLines.amount })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .where(
        and(
          eq(invoiceLines.enrollmentId, q.enrollmentId),
          eq(invoiceLines.kind, 'tuition'),
          gte(invoices.period, current),
        ),
      );
    const amounts = new Map(billed.map((b) => [b.period, b.amount]));
    let period = nextPeriod(current);
    while (amounts.has(period)) period = nextPeriod(period);
    const now = amounts.get(current);
    return {
      period,
      before: priced(e.price, e.percent ?? 0).toString(),
      after: priced(e.price, q.percent).toString(),
      current: now === undefined ? null : { period: current, amount: now.toString() },
    };
  }
}
