import { Inject, Injectable } from '@nestjs/common';
import {
  attendance,
  type Database,
  enrollments,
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
} from '@lg/db';
import { tashkentDayRange } from '@lg/domain';
import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, lte, sql } from 'drizzle-orm';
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

  /** O'quvchining davr ichidagi o'rtacha bahosi */
  async getStudentAverageGrade(
    studentId: string,
    from: string,
    to: string,
  ): Promise<number | null> {
    const [row] = await this.db
      .select({
        avgGrade: sql<number | null>`round(avg(${grades.value})::numeric, 1)::float`,
      })
      .from(grades)
      .innerJoin(lessons, eq(lessons.id, grades.lessonId))
      .where(and(eq(grades.studentId, studentId), gte(lessons.date, from), lte(lessons.date, to)));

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
  ): Promise<{ status: 'paid' | 'pending' | 'overdue'; debtAmount: bigint }> {
    const openInvoices = await this.db
      .select({
        total: invoiceOutstandingSql(invoices.id, invoices.total),
        dueDate: invoices.dueDate,
        status: invoices.status,
      })
      .from(invoices)
      .where(
        and(
          eq(invoices.studentId, studentId),
          inArray(invoices.status, ['open', 'partially_paid']),
        ),
      );

    if (openInvoices.length === 0) {
      return { status: 'paid', debtAmount: 0n };
    }

    let debt = 0n;
    let hasOverdue = false;
    for (const inv of openInvoices) {
      debt += BigInt(inv.total);
      if (inv.dueDate < today) hasOverdue = true;
    }

    return {
      status: hasOverdue ? 'overdue' : 'pending',
      debtAmount: debt,
    };
  }

  /** O'quvchining davr ichidagi test natijalari */
  async getStudentTestResults(studentId: string, from: string, to: string) {
    const rows = await this.db
      .select({
        title: tests.title,
        score: testResults.score,
        maxScore: tests.maxScore,
        percent: sql<number>`round((${testResults.score} * 100.0) / nullif(${tests.maxScore}, 0)::numeric, 1)::float`,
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
      percent: Number(r.percent),
    }));
  }

  /** O'quvchining hozirgi guruhi (bo'lmasa — oxirgisi), eski guruh emas. */
  async findStudentGroupId(studentId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ groupId: enrollments.groupId })
      .from(enrollments)
      .where(eq(enrollments.studentId, studentId))
      .orderBy(sql`${enrollments.endDate} desc nulls first`, desc(enrollments.startDate))
      .limit(1);
    return row?.groupId ?? null;
  }
}
