import {
  approvalRequests,
  attendance,
  type Database,
  enrollments,
  groups,
  ledgerEntries,
  lessons,
  payments,
  paymentSubmissions,
  rooms,
  students,
  users,
} from '@lg/db';
import { tashkentDayRange, tashkentMonthRange } from '@lg/domain';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gte, lt, lte, ne, sql } from 'drizzle-orm';
import { studentNotArchived } from '../../common/db/archive.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

export interface TodayLessonRow {
  id: string;
  start: string;
  group: string;
  teacher: string;
  room: string;
  status: 'upcoming' | 'unmarked' | 'marked' | 'cancelled';
}

const lessonStatus = (r: {
  cancelled: boolean;
  marked: boolean;
  ended: boolean;
}): TodayLessonRow['status'] => {
  if (r.cancelled) return 'cancelled';
  if (r.marked) return 'marked';
  return r.ended ? 'unmarked' : 'upcoming';
};

/** Dars kuni guruhda (arxivda bo'lmagan) o'quvchi bormi — bo'lmasa davomat kutilmaydi (FR-ATT-5). */
const hasStudents = sql`EXISTS (SELECT 1 FROM enrollments e WHERE e.group_id = ${lessons.groupId}
  AND e.start_date <= ${lessons.date} AND (e.end_date IS NULL OR e.end_date >= ${lessons.date})
  AND ${studentNotArchived(sql`e.student_id`)})`;

/** Ko'chib kelgan (Q-103) — yangi o'quvchi emas. */
const transferredIn = sql`EXISTS (SELECT 1 FROM enrollments prev
  WHERE prev.student_id = ${enrollments.studentId} AND prev.end_reason = 'transferred'
    AND prev.end_date = ${enrollments.startDate} - 1)`;

@Injectable()
export class DashboardRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  async getMonthlyRevenue(branchId: string, year: number, month: number): Promise<bigint> {
    const { start, end } = this.getMonthRange(year, month);
    const [row] = await this.db
      .select({ total: sql<bigint>`coalesce(sum(${payments.amount}), 0)` })
      .from(payments)
      .where(
        and(eq(payments.branchId, branchId), gte(payments.paidAt, start), lt(payments.paidAt, end)),
      );
    return BigInt(row?.total ?? 0n);
  }

  async getDailyRevenues(
    branchId: string,
    year: number,
    month: number,
  ): Promise<{ day: number; amount: bigint }[]> {
    const { start, end } = this.getMonthRange(year, month);
    const rows = await this.db
      .select({
        day: sql<number>`EXTRACT(DAY FROM ${payments.paidAt} AT TIME ZONE 'Asia/Tashkent')::int`,
        amount: sql<bigint>`coalesce(sum(${payments.amount}), 0)`,
      })
      .from(payments)
      .where(
        and(eq(payments.branchId, branchId), gte(payments.paidAt, start), lt(payments.paidAt, end)),
      )
      .groupBy(sql`1`)
      .orderBy(sql`1`);

    return rows.map((r) => ({ day: Number(r.day), amount: BigInt(r.amount) }));
  }

  async getDayRevenue(branchId: string, ymd: string): Promise<bigint> {
    const { start, end } = tashkentDayRange(ymd);
    const [row] = await this.db
      .select({ total: sql<bigint>`coalesce(sum(${payments.amount}), 0)` })
      .from(payments)
      .where(
        and(eq(payments.branchId, branchId), gte(payments.paidAt, start), lt(payments.paidAt, end)),
      );
    return BigInt(row?.total ?? 0n);
  }

  async getTotalDebt(branchId: string): Promise<bigint> {
    const rows = await this.db
      .select({ debt: sql<bigint>`coalesce(sum(${ledgerEntries.amount}), 0)` })
      .from(students)
      .innerJoin(ledgerEntries, eq(ledgerEntries.studentId, students.id))
      // T-165: arxivlangan o'quvchining qarzi ham qarz (qarzdorlar ro'yxati bilan bir xil).
      .where(eq(students.branchId, branchId))
      .groupBy(students.id)
      .having(sql`sum(${ledgerEntries.amount}) > 0`);

    return rows.reduce((sum, r) => sum + BigInt(r.debt), 0n);
  }

  async getActiveStudentsCount(branchId: string, todayYmd: string): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(distinct ${enrollments.studentId})` })
      .from(enrollments)
      .innerJoin(groups, eq(enrollments.groupId, groups.id))
      .where(
        and(
          eq(groups.branchId, branchId),
          lte(enrollments.startDate, todayYmd),
          sql`(${enrollments.endDate} IS NULL OR ${enrollments.endDate} >= ${todayYmd})`,
          studentNotArchived(enrollments.studentId),
        ),
      );
    return Number(row?.count ?? 0);
  }

  /**
   * Bugungi davomat: foiz (keldi + kech / belgilangan), kelmaganlar soni va belgilanmagan
   * darslar — tugagan (Toshkent vaqti), bekor qilinmagan, davomati yo'q (FR-ATT-5).
   */
  async getTodayAttendanceStats(
    todayYmd: string,
    now: Date,
  ): Promise<{ attended: number; total: number; unmarked: number; absent: number }> {
    const [attRow] = await this.db
      .select({
        total: sql<number>`count(*)`,
        attended: sql<number>`count(*) filter (where ${attendance.status} IN ('present', 'late'))`,
        absent: sql<number>`count(*) filter (where ${attendance.status} = 'absent')`,
      })
      .from(attendance)
      .innerJoin(lessons, eq(attendance.lessonId, lessons.id))
      .where(and(eq(lessons.date, todayYmd), studentNotArchived(attendance.studentId)));

    const [unmarkedRow] = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(lessons)
      .where(
        and(
          eq(lessons.date, todayYmd),
          ne(lessons.status, 'cancelled'),
          sql`(${lessons.date} + ${lessons.endTime}) AT TIME ZONE 'Asia/Tashkent' <= ${now.toISOString()}::timestamptz`,
          sql`NOT EXISTS (SELECT 1 FROM ${attendance} WHERE ${attendance.lessonId} = ${lessons.id})`,
          hasStudents,
        ),
      );

    return {
      attended: Number(attRow?.attended ?? 0),
      total: Number(attRow?.total ?? 0),
      unmarked: Number(unmarkedRow?.count ?? 0),
      absent: Number(attRow?.absent ?? 0),
    };
  }

  async getStudentFlow(
    branchId: string,
    year: number,
    month: number,
  ): Promise<{ joined: number; left: number }> {
    const startYmd = `${year}-${String(month).padStart(2, '0')}-01`;
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextStartYmd = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;

    const [joinedRow] = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(enrollments)
      .innerJoin(groups, eq(enrollments.groupId, groups.id))
      .where(
        and(
          eq(groups.branchId, branchId),
          gte(enrollments.startDate, startYmd),
          lt(enrollments.startDate, nextStartYmd),
          sql`NOT ${transferredIn}`,
        ),
      );

    const [leftRow] = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(enrollments)
      .innerJoin(groups, eq(enrollments.groupId, groups.id))
      .where(
        and(
          eq(groups.branchId, branchId),
          eq(enrollments.endReason, 'left'), // ko'chgan yoki tugatgan — ketgan emas
          gte(enrollments.endDate, startYmd),
          lt(enrollments.endDate, nextStartYmd),
        ),
      );

    return { joined: Number(joinedRow?.count ?? 0), left: Number(leftRow?.count ?? 0) };
  }

  async getPendingCounts(branchId: string): Promise<{ queue: number; approvals: number }> {
    const [queueRow] = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(paymentSubmissions)
      .where(
        and(
          eq(paymentSubmissions.branchId, branchId),
          eq(paymentSubmissions.status, 'pending_review'),
        ),
      );

    const [appRow] = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(approvalRequests)
      .where(and(eq(approvalRequests.branchId, branchId), eq(approvalRequests.status, 'pending')));

    return { queue: Number(queueRow?.count ?? 0), approvals: Number(appRow?.count ?? 0) };
  }

  /** Bugungi darslar va holati (T-220): tugagan + davomatsiz — «unmarked» (FR-ATT-5). */
  async getTodayLessons(branchId: string, todayYmd: string, now: Date): Promise<TodayLessonRow[]> {
    const rows = await this.db
      .select({
        id: lessons.id,
        start: lessons.startTime,
        cancelled: sql<boolean>`${lessons.status} = 'cancelled'`,
        marked: sql<boolean>`EXISTS (SELECT 1 FROM ${attendance} WHERE ${attendance.lessonId} = ${lessons.id})`,
        ended: sql<boolean>`(${lessons.date} + ${lessons.endTime}) AT TIME ZONE 'Asia/Tashkent' <= ${now.toISOString()}::timestamptz AND ${hasStudents}`,
        groupName: groups.name,
        teacherName: users.fullName,
        roomName: rooms.name,
      })
      .from(lessons)
      .innerJoin(groups, eq(lessons.groupId, groups.id))
      .leftJoin(users, eq(lessons.teacherId, users.id))
      .leftJoin(rooms, eq(lessons.roomId, rooms.id))
      .where(and(eq(groups.branchId, branchId), eq(lessons.date, todayYmd)))
      .orderBy(asc(lessons.startTime));

    return rows.map((r) => ({
      id: r.id,
      start: r.start,
      group: r.groupName,
      teacher: r.teacherName ?? 'Nomaʼlum',
      room: r.roomName ?? 'Xona',
      status: lessonStatus(r),
    }));
  }

  /** R-02b: hafta (dushanbadan) boʻyicha belgilangan davomat; keldi + kechikdi / jami. */
  async getWeeklyAttendance(
    branchId: string,
    from: string,
    to: string,
  ): Promise<{ weekStart: string; attended: number; total: number }[]> {
    const week = sql<string>`date_trunc('week', ${lessons.date})::date::text`;
    const rows = await this.db
      .select({
        weekStart: week,
        total: sql<number>`count(*)::int`,
        attended: sql<number>`(count(*) filter (where ${attendance.status} IN ('present', 'late')))::int`,
      })
      .from(attendance)
      .innerJoin(lessons, eq(attendance.lessonId, lessons.id))
      .innerJoin(groups, eq(lessons.groupId, groups.id))
      .where(and(eq(groups.branchId, branchId), gte(lessons.date, from), lte(lessons.date, to)))
      .groupBy(week);
    return rows.map((r) => ({ ...r, total: Number(r.total), attended: Number(r.attended) }));
  }

  private getMonthRange(year: number, month: number): { start: Date; end: Date } {
    return tashkentMonthRange(`${year}-${String(month).padStart(2, '0')}`);
  }
}
