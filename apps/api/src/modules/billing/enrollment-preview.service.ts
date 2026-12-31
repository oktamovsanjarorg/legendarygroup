import type {
  FreezePreview,
  FreezePreviewQueryInput,
  TransferPreview,
  TransferPreviewQueryInput,
} from '@lg/contracts';
import { type Database, enrollments, groups, invoiceLines, invoices, lessons } from '@lg/db';
import { applyDiscounts } from '@lg/domain';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, lte, ne, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';

const monthAfter = (period: string): string => {
  const [y, m] = period.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
};

/** Guruh amallaridan oldingi koʻrsatkichlar — faqat oʻqish. */
@Injectable()
export class EnrollmentPreviewService {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  private async enrollment(id: string) {
    const [e] = await this.db
      .select({ groupId: enrollments.groupId, percent: enrollments.discountPercent })
      .from(enrollments)
      .where(eq(enrollments.id, id));
    if (!e) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    return e;
  }

  async transfer(q: TransferPreviewQueryInput): Promise<TransferPreview> {
    const e = await this.enrollment(q.enrollmentId);
    const [to] = await this.db
      .select({ price: groups.monthlyPrice })
      .from(groups)
      .where(eq(groups.id, q.toGroupId));
    if (!to) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    const period = q.date.slice(0, 7);
    const [line] = await this.db
      .select({ amount: invoiceLines.amount })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .where(
        and(
          eq(invoiceLines.enrollmentId, q.enrollmentId),
          eq(invoiceLines.kind, 'tuition'),
          eq(invoices.period, period),
        ),
      );
    // Chegirma yangi aʼzolikka oʻtadi (FR-STU-3).
    const percent = e.percent ?? 0;
    const price =
      percent > 0 ? applyDiscounts(to.price, [{ type: 'percent', percent }]).netPrice : to.price;
    return {
      kept: line ? { period, amount: line.amount.toString() } : null,
      next: { period: monthAfter(period), amount: price.toString() },
    };
  }

  async freeze(q: FreezePreviewQueryInput): Promise<FreezePreview> {
    const e = await this.enrollment(q.enrollmentId);
    const regular = and(eq(lessons.groupId, e.groupId), eq(lessons.kind, 'regular'));
    const [horizon] = await this.db
      .select({ last: sql<string | null>`max(${lessons.date})` })
      .from(lessons)
      .where(regular);
    if (!horizon?.last || horizon.last < q.to) return { lessons: null };
    const [row] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(lessons)
      .where(
        and(
          regular,
          ne(lessons.status, 'cancelled'),
          gte(lessons.date, q.from),
          lte(lessons.date, q.to),
        ),
      );
    return { lessons: row?.n ?? 0 };
  }
}
