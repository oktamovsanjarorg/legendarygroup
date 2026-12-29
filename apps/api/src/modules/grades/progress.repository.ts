import { Inject, Injectable } from '@nestjs/common';
import {
  attendance,
  type Database,
  enrollments,
  grades,
  groups,
  lessons,
  students,
  testResults,
  tests,
  testTargets,
} from '@lg/db';
import { and, desc, eq, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { GroupScopeService } from '../org/index.js';

export interface GroupStudentRow {
  studentId: string;
  studentName: string;
  studentCode: string;
}

export interface AttendanceStatRow {
  studentId: string;
  totalLessons: number;
  attendedLessons: number;
}

export interface GradeStatRow {
  studentId: string;
  averageGrade: number;
}

export interface TestStatRow {
  studentId: string;
  averageTestScorePercent: number;
}

/** T-535: test shu guruhga berilgan (alohida o'quvchilarga berilgani guruh reytingiga kirmaydi). */
const toGroup = (groupId: string) =>
  sql`exists (select 1 from ${testTargets} where ${testTargets.testId} = ${tests.id}
    and ${testTargets.groupId} = ${groupId})`;

export interface GradeAverages {
  all: number;
  homework: number;
  activity: number;
}

@Injectable()
export class ProgressRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** Guruh ma'lumotlarini topish */
  async findGroupById(groupId: string) {
    const [row] = await this.db
      .select({
        id: groups.id,
        name: groups.name,
        branchId: groups.branchId,
        gradingConfig: groups.gradingConfig,
      })
      .from(groups)
      .where(eq(groups.id, groupId));
    return row ?? null;
  }

  /** Guruhning bugungi o'quvchilari: ketgan va arxivdagi reytingda o'rin egallamaydi. */
  async findGroupStudents(groupId: string, today: string): Promise<GroupStudentRow[]> {
    const rows = await this.db
      .select({
        studentId: students.id,
        studentName: students.fullName,
        studentCode: students.code,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.groupId, groupId),
          lte(enrollments.startDate, today),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, today)),
          isNull(students.archivedAt),
        ),
      )
      .orderBy(students.fullName);

    return rows.map((r) => ({
      studentId: r.studentId,
      studentName: r.studentName,
      studentCode: `LG-${r.studentCode}`,
    }));
  }

  /** Guruh o'quvchilarining davomat statistikasi */
  async getGroupAttendanceStats(groupId: string): Promise<Map<string, AttendanceStatRow>> {
    const rows = await this.db
      .select({
        studentId: attendance.studentId,
        totalLessons: sql<number>`count(*)::int`,
        attendedLessons: sql<number>`count(case when ${attendance.status} in ('present', 'late') then 1 end)::int`,
      })
      .from(attendance)
      .innerJoin(lessons, eq(lessons.id, attendance.lessonId))
      .where(eq(lessons.groupId, groupId))
      .groupBy(attendance.studentId);

    return new Map(rows.map((r) => [r.studentId, r]));
  }

  /**
   * Guruh o'quvchilarining darsdagi baholar o'rtachasi: `all` — reyting bali uchun (FR-GRD-5),
   * `homework` va `activity` — ko'rsatish uchun alohida.
   */
  async getGroupGradesStats(groupId: string): Promise<Map<string, GradeAverages>> {
    const avgOf = (kind: 'homework' | 'activity') =>
      sql<
        number | null
      >`round((avg(${grades.value}) filter (where ${grades.kind} = ${kind}))::numeric, 1)::float`;
    const rows = await this.db
      .select({
        studentId: grades.studentId,
        all: sql<number>`round(avg(${grades.value})::numeric, 1)::float`,
        homework: avgOf('homework'),
        activity: avgOf('activity'),
      })
      .from(grades)
      .innerJoin(lessons, eq(lessons.id, grades.lessonId))
      .where(eq(lessons.groupId, groupId))
      .groupBy(grades.studentId);

    return new Map(
      rows.map((r) => [
        r.studentId,
        {
          all: Number(r.all),
          homework: Number(r.homework ?? 0),
          activity: Number(r.activity ?? 0),
        },
      ]),
    );
  }

  /** Guruh o'quvchilarining e'lon qilingan testlar statistikasi */
  async getGroupTestStats(groupId: string): Promise<Map<string, number>> {
    const rows = await this.db
      .select({
        studentId: testResults.studentId,
        avgPercent: sql<number>`round(avg((${testResults.score} * 100.0) / nullif(${tests.maxScore}, 0))::numeric, 1)::float`,
      })
      .from(testResults)
      .innerJoin(tests, eq(tests.id, testResults.testId))
      .where(and(toGroup(groupId), eq(tests.status, 'published')))
      .groupBy(testResults.studentId);

    return new Map(rows.map((r) => [r.studentId, Number(r.avgPercent)]));
  }

  /** O'quvchining so'nggi davomat yozuvlari */
  async getStudentAttendanceTrend(studentId: string, groupId: string) {
    return this.db
      .select({
        lessonId: attendance.lessonId,
        date: lessons.date,
        status: attendance.status,
        lateMinutes: attendance.lateMinutes,
      })
      .from(attendance)
      .innerJoin(lessons, eq(lessons.id, attendance.lessonId))
      .where(and(eq(attendance.studentId, studentId), eq(lessons.groupId, groupId)))
      .orderBy(desc(lessons.date))
      .limit(30);
  }

  /** O'quvchining so'nggi baholar yozuvlari */
  async getStudentGradesTrend(studentId: string, groupId: string) {
    return this.db
      .select({
        lessonId: grades.lessonId,
        date: lessons.date,
        kind: grades.kind,
        value: grades.value,
      })
      .from(grades)
      .innerJoin(lessons, eq(lessons.id, grades.lessonId))
      .where(and(eq(grades.studentId, studentId), eq(lessons.groupId, groupId)))
      .orderBy(desc(lessons.date))
      .limit(50);
  }

  /**
   * O'quvchining e'lon qilingan test natijalari: shu guruhga berilgan va alohida o'ziga berilganlar (T-535).
   * `teacherId` — ustoz ko'rayotgan bo'lsa: alohida berilganlardan faqat o'zi yaratgani.
   */
  async getStudentTestResults(studentId: string, groupId: string, teacherId?: string) {
    const alone = sql`exists (select 1 from ${testTargets} where ${testTargets.testId} = ${tests.id}
      and ${testTargets.studentId} = ${studentId})`;
    const individual = and(alone, teacherId ? eq(tests.createdBy, teacherId) : undefined);
    const rows = await this.db
      .select({
        testId: tests.id,
        title: tests.title,
        date: tests.date,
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
          or(toGroup(groupId), individual),
        ),
      )
      .orderBy(desc(tests.date));

    return rows.map((r) => ({
      testId: r.testId,
      title: r.title,
      date: r.date,
      score: r.score,
      maxScore: r.maxScore,
      percent: Number(r.percent),
    }));
  }

  /**
   * O'quvchining hozirgi guruhi (bo'lmasa — oxirgisi), eski guruh ham, hali boshlanmagani ham emas
   * (T-543). `within` — faqat shu guruhlardan (ustozniki).
   */
  async findStudentPrimaryGroup(
    studentId: string,
    today: string,
    within?: ReturnType<GroupScopeService['activeAssignments']>,
  ) {
    const [row] = await this.db
      .select({ groupId: enrollments.groupId, groupName: groups.name })
      .from(enrollments)
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(
        and(
          eq(enrollments.studentId, studentId),
          within ? inArray(enrollments.groupId, within) : undefined,
        ),
      )
      .orderBy(
        sql`${enrollments.startDate} > ${today}`,
        sql`${enrollments.endDate} desc nulls first`,
        desc(enrollments.startDate),
      )
      .limit(1);
    return row ?? null;
  }

  async wasEnrolled(studentId: string, groupId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(and(eq(enrollments.studentId, studentId), eq(enrollments.groupId, groupId)))
      .limit(1);
    return row !== undefined;
  }
}
