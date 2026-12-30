import { Inject, Injectable } from '@nestjs/common';
import {
  attendance,
  type Database,
  grades,
  guardians,
  invoiceOutstandingSql,
  invoices,
  lessons,
  oralCheckMarks,
  oralChecks,
  studentGuardians,
  students,
  teacherComments,
  testResults,
  tests,
  testMaxScoreSql,
  testScoreSql,
} from '@lg/db';
import { tashkentDayRange, scorePercent } from '@lg/domain';
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, lte, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

export interface GuardianStudentLink {
  guardianUserId: string;
  guardianName: string;
  studentId: string;
  studentName: string;
  branchId: string;
}

@Injectable()
export class ParentDigestRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** Barcha ota-onalar va ularning farzandlari bog'lanishlarini olish */
  async findAllGuardianStudents(): Promise<GuardianStudentLink[]> {
    const rows = await this.db
      .select({
        guardianUserId: guardians.userId,
        guardianName: guardians.fullName,
        studentId: studentGuardians.studentId,
        studentName: students.fullName,
        branchId: students.branchId,
      })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .innerJoin(students, eq(students.id, studentGuardians.studentId))
      // Arxivdagi farzand va bildirishnomasi o'chirilgan bog'lanish — hisobotsiz (to'lov cheki kabi).
      .where(
        and(
          isNotNull(guardians.userId),
          eq(studentGuardians.notify, true),
          isNull(students.archivedAt),
        ),
      );

    return rows
      .filter((r): r is typeof r & { guardianUserId: string } => Boolean(r.guardianUserId))
      .map((r) => ({
        guardianUserId: r.guardianUserId,
        guardianName: r.guardianName,
        studentId: r.studentId,
        studentName: r.studentName,
        branchId: r.branchId,
      }));
  }

  /** O'quvchining davr ichidagi davomat ko'rsatkichi */
  async getStudentAttendance(studentId: string, from: string, to: string) {
    const [row] = await this.db
      .select({
        totalLessons: sql<number>`count(*)::int`,
        attendedLessons: sql<number>`count(case when ${attendance.status} in ('present', 'late') then 1 end)::int`,
      })
      .from(attendance)
      .innerJoin(lessons, eq(lessons.id, attendance.lessonId))
      .where(
        and(eq(attendance.studentId, studentId), gte(lessons.date, from), lte(lessons.date, to)),
      );

    return {
      totalLessons: Number(row?.totalLessons ?? 0),
      attendedLessons: Number(row?.attendedLessons ?? 0),
    };
  }

  /** O'quvchining davr ichidagi o'rtacha bahosi — bitta tur bo'yicha */
  async getStudentAverageGrade(
    studentId: string,
    from: string,
    to: string,
    kind: 'homework' | 'activity',
  ): Promise<number | null> {
    const [row] = await this.db
      .select({
        avgGrade: sql<number | null>`round(avg(${grades.value})::numeric, 1)::float`,
      })
      .from(grades)
      .innerJoin(lessons, eq(lessons.id, grades.lessonId))
      .where(
        and(
          eq(grades.studentId, studentId),
          eq(grades.kind, kind),
          gte(lessons.date, from),
          lte(lessons.date, to),
        ),
      );

    return row?.avgGrade == null ? null : Number(row.avgGrade);
  }

  /** T-319 savol-javob: davrda o'tdi / belgilangan (qatnashmagan — kirmaydi). */
  async getStudentOral(
    studentId: string,
    from: string,
    to: string,
  ): Promise<{ passed: number; total: number }> {
    const [row] = await this.db
      .select({
        passed: sql<number>`count(*) filter (where ${oralCheckMarks.passed})::int`,
        total: sql<number>`count(*)::int`,
      })
      .from(oralCheckMarks)
      .innerJoin(oralChecks, eq(oralChecks.id, oralCheckMarks.checkId))
      .where(
        and(
          eq(oralCheckMarks.studentId, studentId),
          gte(oralChecks.date, from),
          lte(oralChecks.date, to),
        ),
      );
    return { passed: Number(row?.passed ?? 0), total: Number(row?.total ?? 0) };
  }

  /** O'quvchining davr ichidagi ustoz izohlari (faqat guardian ko'rinishidagilari) */
  async getStudentComments(studentId: string, from: string, to: string): Promise<string[]> {
    const rows = await this.db
      .select({ text: teacherComments.text })
      .from(teacherComments)
      .leftJoin(lessons, eq(lessons.id, teacherComments.lessonId))
      .where(
        and(
          eq(teacherComments.studentId, studentId),
          eq(teacherComments.visibility, 'guardian'),
          gte(teacherComments.createdAt, tashkentDayRange(from).start),
          lt(teacherComments.createdAt, tashkentDayRange(to).end),
        ),
      )
      .orderBy(desc(teacherComments.createdAt))
      .limit(5);

    return rows.map((r) => r.text);
  }

  /** O'quvchining joriy to'lov holati va qarzi */
  async getStudentBillingStatus(
    studentId: string,
    today: string,
  ): Promise<{
    status: 'paid' | 'pending' | 'overdue';
    debtAmount: bigint;
    /** Muddati oʻtgan qismi; qolgani — hali toʻlash vaqti kelmagan hisob. */
    overdueAmount: bigint;
    /** Muddati oʻtmaganlardan eng yaqini. */
    nextDueDate: string | null;
  }> {
    const rows = await this.db
      .select({
        total: invoiceOutstandingSql(invoices.id, invoices.total),
        dueDate: invoices.dueDate,
      })
      .from(invoices)
      .where(
        and(
          eq(invoices.studentId, studentId),
          inArray(invoices.status, ['open', 'partially_paid']),
        ),
      )
      .orderBy(asc(invoices.dueDate));
    const open = rows
      .map((r) => ({ dueDate: r.dueDate, total: BigInt(r.total) }))
      .filter((r) => r.total > 0n);
    const sum = (list: typeof open) => list.reduce((acc, r) => acc + r.total, 0n);
    const overdue = open.filter((r) => r.dueDate < today);
    return {
      status: overdue.length > 0 ? 'overdue' : open.length > 0 ? 'pending' : 'paid',
      debtAmount: sum(open),
      overdueAmount: sum(overdue),
      nextDueDate: open.find((r) => r.dueDate >= today)?.dueDate ?? null,
    };
  }

  /** O'quvchining davr ichidagi test natijalari */
  async getStudentTestResults(studentId: string, from: string, to: string) {
    const rows = await this.db
      .select({
        title: tests.title,
        score: testScoreSql,
        maxScore: testMaxScoreSql,
      })
      .from(testResults)
      .innerJoin(tests, eq(tests.id, testResults.testId))
      .where(
        and(
          eq(testResults.studentId, studentId),
          eq(tests.status, 'published'),
          gte(tests.date, from),
          lte(tests.date, to),
        ),
      )
      .orderBy(desc(tests.date));

    return rows.map((r) => ({
      title: r.title,
      score: r.score,
      maxScore: r.maxScore,
      percent: scorePercent(r.score, r.maxScore),
    }));
  }
}
