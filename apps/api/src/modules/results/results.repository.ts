import { Inject, Injectable } from '@nestjs/common';
import type { GroupScope } from '../org/index.js';
import {
  attendance,
  courses,
  type Database,
  enrollments,
  grades,
  groups,
  groupTeachers,
  lessons,
  oralCheckMarks,
  oralChecks,
  students,
  tests,
  testResults,
  testTargets,
  testMaxScoreSql,
  testScoreSql,
} from '@lg/db';
import type { RawGroupData } from '@lg/domain';
import {
  and,
  asc,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNull,
  lte,
  ne,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { users } from '@lg/db';

export interface Period {
  from: string;
  to: string;
}

type GroupMeta = Pick<RawGroupData, 'group' | 'teacherId' | 'courseId'>;

/** Davrdagi o'tilgan (bekor qilinmagan) dars sharti. */
const heldIn = (p: Period): SQL =>
  and(gte(lessons.date, p.from), lte(lessons.date, p.to), ne(lessons.status, 'cancelled')) as SQL;

/**
 * «Natijalar» xom ma'lumoti (T-211). Faqat o'qish; scope'ni service beradi (`GroupScope`).
 * So'rovlar guruhlar to'plami bo'yicha — umumiy hisobotda N+1 yo'q.
 */
@Injectable()
export class ResultsRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** Scope'dagi, davrda kamida bitta darsi bo'lgan guruhlar. */
  async activeGroupIds(scope: GroupScope, p: Period): Promise<string[]> {
    const hasLessons = exists(
      this.db
        .select({ id: lessons.id })
        .from(lessons)
        .where(and(eq(lessons.groupId, groups.id), heldIn(p))),
    );
    const where = scope.kind === 'all' ? hasLessons : and(hasLessons, scope.where);
    const rows = await this.db.select({ id: groups.id }).from(groups).where(where);
    return rows.map((r) => r.id);
  }

  /**
   * Arxivdagi o'quvchilar guruh hisobotlariga kirmaydi (FR-STU-6); `studentId` — o'quvchining
   * o'z hisoboti: arxivda bo'lsa ham tarixi ochiq (02 §3).
   */
  async load(groupIds: readonly string[], p: Period, studentId?: string): Promise<RawGroupData[]> {
    if (groupIds.length === 0) return [];
    const ids = [...groupIds];
    const [meta, ls, enr, att, gr, ts, os] = await Promise.all([
      this.meta(ids, p),
      this.lessons(ids, p),
      this.enrollments(ids, p, studentId),
      this.attendance(ids, p),
      this.grades(ids, p),
      this.tests(ids, p),
      this.orals(ids, p),
    ]);
    return meta.map((m) => {
      const id = m.group.id;
      return {
        ...m,
        lessons: ls.filter((l) => l.groupId === id),
        enrollments: enr.filter((e) => e.groupId === id),
        attendance: att.filter((a) => a.groupId === id),
        grades: gr.filter((g) => g.groupId === id),
        tests: ts.filter((t) => t.groupId === id),
        orals: os.filter((o) => o.groupId === id),
      };
    });
  }

  private async meta(ids: string[], p: Period): Promise<GroupMeta[]> {
    const rows = await this.db
      .select({
        id: groups.id,
        name: groups.name,
        courseId: groups.courseId,
        courseName: courses.name,
        grading: groups.gradingConfig,
      })
      .from(groups)
      .innerJoin(courses, eq(courses.id, groups.courseId))
      .where(inArray(groups.id, ids))
      .orderBy(asc(groups.name));
    const teachers = await this.mainTeachers(ids, p);
    return rows.map((r) => {
      const t = teachers.get(r.id);
      return {
        group: {
          id: r.id,
          name: r.name,
          courseName: r.courseName,
          teacherName: t?.name ?? null,
          scale: r.grading.scale,
          kinds: [...r.grading.kinds],
        },
        teacherId: t?.id ?? null,
        courseId: r.courseId,
      };
    });
  }

  /** Davr oxiridagi (bo'lmasa — davrdagi eng so'nggi) asosiy ustoz. */
  private async mainTeachers(ids: string[], p: Period) {
    const rows = await this.db
      .select({ groupId: groupTeachers.groupId, id: users.id, name: users.fullName })
      .from(groupTeachers)
      .innerJoin(users, eq(users.id, groupTeachers.teacherId))
      .where(
        and(
          inArray(groupTeachers.groupId, ids),
          eq(groupTeachers.role, 'main'),
          lte(groupTeachers.fromDate, p.to),
          or(isNull(groupTeachers.toDate), gte(groupTeachers.toDate, p.from)),
        ),
      )
      .orderBy(desc(groupTeachers.fromDate));
    const out = new Map<string, { id: string; name: string }>();
    for (const r of rows) if (!out.has(r.groupId)) out.set(r.groupId, { id: r.id, name: r.name });
    return out;
  }

  private lessons(ids: string[], p: Period) {
    return this.db
      .select({
        id: lessons.id,
        groupId: lessons.groupId,
        date: lessons.date,
        topic: lessons.topic,
      })
      .from(lessons)
      .where(and(inArray(lessons.groupId, ids), heldIn(p)))
      .orderBy(asc(lessons.date), asc(lessons.startTime));
  }

  private enrollments(ids: string[], p: Period, studentId?: string) {
    return this.db
      .select({
        groupId: enrollments.groupId,
        studentId: enrollments.studentId,
        code: students.code,
        fullName: students.fullName,
        start: enrollments.startDate,
        end: enrollments.endDate,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          inArray(enrollments.groupId, ids),
          lte(enrollments.startDate, p.to),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, p.from)),
          or(isNull(students.archivedAt), studentId ? eq(students.id, studentId) : undefined),
        ),
      );
  }

  private attendance(ids: string[], p: Period) {
    return this.db
      .select({
        groupId: lessons.groupId,
        lessonId: attendance.lessonId,
        studentId: attendance.studentId,
        status: attendance.status,
        lateMinutes: attendance.lateMinutes,
      })
      .from(attendance)
      .innerJoin(lessons, eq(lessons.id, attendance.lessonId))
      .where(and(inArray(lessons.groupId, ids), heldIn(p)));
  }

  private grades(ids: string[], p: Period) {
    return this.db
      .select({
        groupId: lessons.groupId,
        lessonId: grades.lessonId,
        studentId: grades.studentId,
        kind: grades.kind,
        value: grades.value,
      })
      .from(grades)
      .innerJoin(lessons, eq(lessons.id, grades.lessonId))
      .where(and(inArray(lessons.groupId, ids), heldIn(p)));
  }

  /**
   * Faqat e'lon qilingan testlar: qoralama natija ota-onaga ham, hisobotga ham chiqmaydi. T-535: test har guruh
   * jurnalida o'z guruhi o'quvchilari natijasi bilan turadi; alohida tanlangan o'quvchilar testi bu yerga kirmaydi.
   */
  private async tests(ids: string[], p: Period) {
    const toGroups = and(eq(testTargets.testId, tests.id), inArray(testTargets.groupId, ids));
    const inPeriod = and(
      eq(tests.status, 'published'),
      gte(tests.date, p.from),
      lte(tests.date, p.to),
    );
    const [ts, results] = await Promise.all([
      this.db
        .select({
          id: tests.id,
          groupId: testTargets.groupId,
          title: tests.title,
          date: tests.date,
          maxScore: testMaxScoreSql,
        })
        .from(tests)
        .innerJoin(testTargets, toGroups)
        .where(inPeriod)
        .orderBy(asc(tests.date), asc(tests.title)),
      this.db
        .select({
          testId: testResults.testId,
          groupId: testTargets.groupId,
          studentId: testResults.studentId,
          score: testScoreSql,
        })
        .from(testResults)
        .innerJoin(tests, eq(tests.id, testResults.testId))
        .innerJoin(testTargets, toGroups)
        .where(and(inPeriod, this.memberWhenWritten())),
    ]);
    return ts.map((t) => ({
      ...t,
      results: results.filter((r) => r.testId === t.id && r.groupId === t.groupId),
    }));
  }

  /** Test kunidan natija yozilgan kungacha guruhda bo'lgan (ochiq testga keyin qo'shilgan ham). */
  private memberWhenWritten(): SQL {
    const written = sql`(${testResults.createdAt} at time zone 'Asia/Tashkent')::date`;
    return exists(
      this.db
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.groupId, testTargets.groupId),
            eq(enrollments.studentId, testResults.studentId),
            sql`${enrollments.startDate} <= greatest(${tests.date}, ${written})`,
            or(isNull(enrollments.endDate), gte(enrollments.endDate, tests.date)),
          ),
        ),
    );
  }

  /** T-319 savol-javoblar va belgilari (BR-48). */
  private async orals(ids: string[], p: Period) {
    const os = await this.db
      .select({
        id: oralChecks.id,
        groupId: oralChecks.groupId,
        topic: oralChecks.topic,
        date: oralChecks.date,
      })
      .from(oralChecks)
      .where(
        and(
          inArray(oralChecks.groupId, ids),
          gte(oralChecks.date, p.from),
          lte(oralChecks.date, p.to),
        ),
      )
      .orderBy(asc(oralChecks.date), asc(oralChecks.createdAt));
    const marks = os.length
      ? await this.db
          .select({
            checkId: oralCheckMarks.checkId,
            studentId: oralCheckMarks.studentId,
            passed: oralCheckMarks.passed,
            note: oralCheckMarks.note,
          })
          .from(oralCheckMarks)
          .where(
            inArray(
              oralCheckMarks.checkId,
              os.map((o) => o.id),
            ),
          )
      : [];
    return os.map((o) => ({ ...o, marks: marks.filter((m) => m.checkId === o.id) }));
  }
}
