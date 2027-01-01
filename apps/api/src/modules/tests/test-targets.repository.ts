import type { TestTargets, TestTargetsView } from '@lg/contracts';
import {
  courses,
  type Database,
  enrollments,
  groups,
  groupTeachers,
  students,
  testAttempts,
  type TestRow,
  tests,
  testTargets,
  type Transaction,
} from '@lg/db';
import type { SubjectSource } from '@lg/domain';
import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  countDistinct,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { alias, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

type Exec = Database | Transaction;
type Ref = AnyPgColumn | SQL | string;

/** Aʼzolik oraligʻi (ikkala chet ham kiradi); bitta kun — `from === to`. */
export interface Window {
  from: string;
  to: string;
}

export interface TargetRow {
  testId: string;
  groupId: string | null;
  groupName: string | null;
  studentId: string | null;
  studentName: string | null;
}

export interface AudienceStudent {
  id: string;
  code: number;
  fullName: string;
  userId: string | null;
}

interface ReceiveOptions {
  /** Berilmasa — guruhda istalgan vaqtda boʻlgan. */
  window?: Window;
  /** `test_targets` qatoriga (`tt_`) qoʻshimcha shart: ustozga faqat oʻz guruhlari. */
  limit?: SQL;
}

/**
 * T-535: oʻquvchi test oluvchisimi — alohida tanlangan yoki test guruhlaridan birida aʼzo. `exists` boʻlgani uchun
 * ikki guruhdagi oʻquvchi ham bir marta chiqadi.
 */
export function receives(testId: Ref, studentId: Ref, o: ReceiveOptions = {}): SQL {
  const member = o.window
    ? sql` and e_.start_date <= ${o.window.to} and (e_.end_date is null or e_.end_date >= ${o.window.from})`
    : sql``;
  return sql`exists (select 1 from test_targets tt_ where tt_.test_id = ${testId}
    ${o.limit ? sql`and ${o.limit}` : sql``}
    and (tt_.student_id = ${studentId} or exists (select 1 from enrollments e_
      where e_.group_id = tt_.group_id and e_.student_id = ${studentId}${member})))`;
}

const memberIn = (w: Window) =>
  and(
    lte(enrollments.startDate, w.to),
    or(isNull(enrollments.endDate), gte(enrollments.endDate, w.from)),
  );

export const targetsView = (rows: readonly TargetRow[]): TestTargetsView => ({
  groups: rows.flatMap((r) => (r.groupId ? [{ id: r.groupId, name: r.groupName ?? '' }] : [])),
  students: rows.flatMap((r) =>
    r.studentId ? [{ id: r.studentId, fullName: r.studentName ?? '' }] : [],
  ),
});

/** Oldingi reliz oʻqiydigan `tests.group_id`: faqat bitta guruh boʻlsa. */
export const legacyGroupId = (t: TestTargets): string | null =>
  t.groupIds.length === 1 && t.studentIds.length === 0 ? (t.groupIds[0] ?? null) : null;

/** T-535: `test_targets` — test kimga berilgani va undan kelib chiqadigan oʻquvchilar. */
@Injectable()
export class TestTargetsRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  async list(testIds: readonly string[], exec: Exec = this.db): Promise<TargetRow[]> {
    if (testIds.length === 0) return [];
    return exec
      .select({
        testId: testTargets.testId,
        groupId: testTargets.groupId,
        groupName: groups.name,
        studentId: testTargets.studentId,
        studentName: students.fullName,
      })
      .from(testTargets)
      .leftJoin(groups, eq(groups.id, testTargets.groupId))
      .leftJoin(students, eq(students.id, testTargets.studentId))
      .where(inArray(testTargets.testId, [...testIds]))
      .orderBy(asc(groups.name), asc(students.fullName));
  }

  /** Roʻyxatni toʻliq almashtiradi va `tests.group_id`ni moslaydi. */
  async replace(tx: Transaction, testId: string, t: TestTargets): Promise<void> {
    await tx.delete(testTargets).where(eq(testTargets.testId, testId));
    await this.insert(tx, testId, t);
    await tx
      .update(tests)
      .set({ groupId: legacyGroupId(t) })
      .where(eq(tests.id, testId));
  }

  async insert(tx: Exec, testId: string, t: TestTargets): Promise<void> {
    const rows = [
      ...t.groupIds.map((groupId) => ({ testId, groupId })),
      ...t.studentIds.map((studentId) => ({ testId, studentId })),
    ];
    if (rows.length) await tx.insert(testTargets).values(rows).onConflictDoNothing();
  }

  /** Oluvchilar (arxivdagilarsiz), har biri bir marta, ism boʻyicha. */
  async audience(
    testId: string,
    o: ReceiveOptions & { window: Window },
  ): Promise<AudienceStudent[]> {
    const rows = await this.db
      .select({
        id: students.id,
        code: students.code,
        fullName: students.fullName,
        userId: students.userId,
      })
      .from(students)
      .where(and(isNull(students.archivedAt), receives(testId, students.id, o)))
      .orderBy(asc(students.fullName));
    return rows.map((r) => ({ ...r, code: Number(r.code) }));
  }

  /**
   * Har test uchun oluvchilar soni (roʻyxat — N+1 siz); ikki guruhdagi oʻquvchi — bir marta. Oddiy
   * test — oʻz kunidagi aʼzolar (`receiveWindow`): keyin kelgan oʻquvchi «12/13»da sanalmaydi (T-639).
   */
  async audienceCounts(
    testIds: readonly string[],
    window: Window,
    limit?: SQL,
  ): Promise<Map<string, number>> {
    if (testIds.length === 0) return new Map();
    const tt = alias(testTargets, 'tt_');
    const day = (online: string) =>
      sql`case when ${tests.mode} = 'online' then ${online}::date else ${tests.date} end`;
    const member = and(
      lte(enrollments.startDate, day(window.to)),
      or(isNull(enrollments.endDate), gte(enrollments.endDate, day(window.from))),
    );
    const rows = await this.db
      .select({ testId: tt.testId, n: countDistinct(students.id) })
      .from(tt)
      .innerJoin(tests, eq(tests.id, tt.testId))
      .leftJoin(enrollments, and(eq(enrollments.groupId, tt.groupId), member))
      .innerJoin(
        students,
        and(
          eq(students.id, sql`coalesce(${tt.studentId}, ${enrollments.studentId})`),
          isNull(students.archivedAt),
        ),
      )
      .where(and(inArray(tt.testId, [...testIds]), limit))
      .groupBy(tt.testId);
    return new Map(rows.map((r) => [r.testId, r.n]));
  }

  /** Oʻquvchi shu oraliqda oluvchi va arxivda emas. */
  async isReceiver(testId: string, studentId: string, window: Window): Promise<boolean> {
    const [row] = await this.db
      .select({ id: students.id })
      .from(students)
      .where(
        and(
          eq(students.id, studentId),
          isNull(students.archivedAt),
          receives(testId, studentId, { window }),
        ),
      );
    return !!row;
  }

  /** Urinishi bor oluvchilar soni — oluvchilar oʻzgarganda hech kim natijasi bilan chiqib qolmasin. */
  async attemptedReceivers(tx: Transaction, testId: string): Promise<number> {
    const [row] = await tx
      .select({ n: count() })
      .from(testAttempts)
      .where(
        and(eq(testAttempts.testId, testId), receives(testAttempts.testId, testAttempts.studentId)),
      );
    return row?.n ?? 0;
  }

  /**
   * T-541: test fanini aniqlash uchun guruhlar — test berilganlari; alohida oʻquvchilarga berilgan boʻlsa — ularning
   * shu kungi guruhlari (test muallifi dars beradigani boʻlsa, faqat oʻshalar).
   */
  async subjectSources(test: Pick<TestRow, 'id' | 'date' | 'createdBy'>): Promise<SubjectSource[]> {
    const day = { from: test.date, to: test.date };
    const target = (cond: SQL) =>
      sql`exists (select 1 from test_targets tt_ where tt_.test_id = ${test.id} and ${cond})`;
    const viaStudent = this.db
      .select({ id: enrollments.groupId })
      .from(enrollments)
      .where(and(memberIn(day), target(sql`tt_.student_id = ${enrollments.studentId}`)));
    const rows = await this.db
      .select({
        subject: groups.subject,
        name: groups.name,
        course: courses.name,
        direct: sql<boolean>`${target(sql`tt_.group_id = ${groups.id}`)}`,
        own: sql<boolean>`exists (select 1 from ${groupTeachers} where ${groupTeachers.groupId} = ${groups.id}
          and ${groupTeachers.teacherId} = ${test.createdBy} and ${groupTeachers.fromDate} <= ${test.date}
          and (${groupTeachers.toDate} is null or ${groupTeachers.toDate} >= ${test.date}))`,
      })
      .from(groups)
      .innerJoin(courses, eq(courses.id, groups.courseId))
      .where(or(target(sql`tt_.group_id = ${groups.id}`), inArray(groups.id, viaStudent)));
    const taught = rows.some((r) => !r.direct && r.own);
    return rows.filter((r) => r.direct || r.own || !taught);
  }

  /** Mavjud va (ustoz uchun) `scope` ichidagi guruhlar. */
  async visibleGroupIds(ids: readonly string[], scope?: SQL): Promise<string[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({ id: groups.id })
      .from(groups)
      .where(and(inArray(groups.id, [...ids]), scope));
    return rows.map((r) => r.id);
  }

  /** Arxivda boʻlmagan va (ustoz uchun) `scope` ichidagi oʻquvchilar. */
  async visibleStudentIds(ids: readonly string[], scope?: SQL): Promise<string[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({ id: students.id })
      .from(students)
      .where(and(inArray(students.id, [...ids]), isNull(students.archivedAt), scope));
    return rows.map((r) => r.id);
  }

  /** «Kimga»: `today` kuni aʼzoligi bor oʻquvchilar va ularning guruhlari. */
  async membersOf(groupIds: readonly string[], today: string) {
    if (groupIds.length === 0) return [];
    return this.db
      .select({
        id: students.id,
        fullName: students.fullName,
        groupIds: sql<string[]>`array_agg(distinct ${enrollments.groupId})`,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          inArray(enrollments.groupId, [...groupIds]),
          memberIn({ from: today, to: today }),
          isNull(students.archivedAt),
        ),
      )
      .groupBy(students.id, students.fullName)
      .orderBy(asc(students.fullName));
  }
}

/** Test natijasi kutiladigan kunlar: oddiy test — oʻz kuni; onlayn — kunidan yopilishigacha (yoki bugun). */
export function receiveWindow(
  t: Pick<TestRow, 'mode' | 'date'>,
  closedOn: string | null,
  today: string,
): Window {
  const last = closedOn ?? today;
  return { from: t.date, to: t.mode === 'online' && last > t.date ? last : t.date };
}
