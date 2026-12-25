import { Inject, Injectable } from '@nestjs/common';
import { type Database, enrollments, groups, type Transaction } from '@lg/db';
import { type Clock, type FutureMonth, lessonHorizon, monthEndYmd } from '@lg/domain';
import { and, eq, sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { ActiveEnrollmentInfo } from './billing.types.js';
import { billedFrom, enrollmentLine } from './enrollment-line.js';
import {
  billableGroup,
  countPlannedLessons,
  notTransferredIn,
} from './group-billing.repository.js';

/** Eng uzoq oldindan to'lash: 3 yil. */
const HORIZON = 36;

/**
 * T-529: hisobi hali yozilmagan oylar va narxi — oylik generator shartlari bilan
 * (`findActiveEnrollmentsForMonth`, `enrollmentLine`), shuning uchun chekdagi muddat keyin
 * yoziladigan hisobga mos: guruhdan chiqish, ko'chirish (Q-103), keyinroq boshlanadigan guruh.
 */
@Injectable()
export class FutureMonthsRepository {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async months(
    studentId: string,
    from: string,
    client: Database | Transaction = this.db,
  ): Promise<FutureMonth[]> {
    const months = new Map<string, FutureMonth>();
    const repo = {
      // Tranzaksiya ichida shu ulanish: ikkinchisini kutib qolmaydi
      countPlannedLessons: (groupId: string, start: string, end: string) =>
        countPlannedLessons(client, groupId, start, end),
    };
    const planned = lessonHorizon(this.clock.today());
    for (const { period, ...enrollment } of await this.enrollments(studentId, from, client)) {
      const month = { period, start: `${period}-01`, end: monthEndYmd(period) };
      const start = billedFrom(enrollment, month.start);
      if (start > month.start && month.end > planned) {
        // Oy o'rtasida keladi, darslari hali rejalanmagan: ulushi (BR-3) noma'lum — taxmin yozilmaydi
        months.delete(period);
        break;
      }
      const { amount } = await enrollmentLine(repo, enrollment, month);
      if (amount <= 0n) continue;
      const seen = months.get(period);
      months.set(period, {
        period,
        start: seen && seen.start < start ? seen.start : start,
        price: (seen?.price ?? 0n) + amount,
      });
    }
    return [...months.values()];
  }

  /** Har oy uchun hisob yoziladigan a'zoliklar, eski oydan. */
  private enrollments(
    studentId: string,
    from: string,
    client: Database | Transaction,
  ): Promise<(ActiveEnrollmentInfo & { period: string })[]> {
    const start = sql`m.start`;
    const series = sql`(SELECT (${from}::date + make_interval(months => n))::date AS start
      FROM generate_series(0, ${HORIZON - 1}::int) n) m`;
    return client
      .select({
        period: sql<string>`to_char(${start}, 'YYYY-MM')`.as('period'),
        enrollmentId: enrollments.id,
        studentId: enrollments.studentId,
        groupId: enrollments.groupId,
        startDate: enrollments.startDate,
        endDate: enrollments.endDate,
        discountPercent: enrollments.discountPercent,
        firstMonthFull: enrollments.firstMonthFull,
        monthlyPrice: groups.monthlyPrice,
        groupName: groups.name,
        groupStatus: groups.status,
      })
      .from(enrollments)
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .innerJoin(
        series,
        sql`${enrollments.startDate} < ${start} + interval '1 month'
          AND (${enrollments.endDate} IS NULL OR ${enrollments.endDate} >= ${start})`,
      )
      .where(
        and(eq(enrollments.studentId, studentId), billableGroup(start), notTransferredIn(start)),
      )
      .orderBy(start);
  }
}
