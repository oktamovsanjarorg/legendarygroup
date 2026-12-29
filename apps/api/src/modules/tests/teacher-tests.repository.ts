import {
  type Database,
  groups,
  groupTeachers,
  testAttempts,
  testResults,
  type TestRow,
  tests,
  testMaxScoreSql,
  testScoreSql,
} from '@lg/db';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, avg, count, desc, eq, inArray, ne, type SQL, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { receives } from './test-targets.repository.js';

export interface TestStats {
  submitted: number;
  averagePercent: number | null;
}

/** «Testlar» roʻyxati soʻrovlari (T-535): har biri testlar toʻplami boʻyicha — N+1 yoʻq. */
@Injectable()
export class TeacherTestsRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /**
   * `teacher` — oʻz guruhlariga berilgan va guruhsiz oʻzi yaratgan testlar; yoʻq — hammasi (Direktor/Administrator).
   */
  list(limit: number, groupId?: string, teacher?: { id: string; groups: SQL }): Promise<TestRow[]> {
    const toGroup = (cond: SQL) =>
      sql`exists (select 1 from test_targets tt_ where tt_.test_id = ${tests.id} and ${cond})`;
    const mine = teacher
      ? sql`(${toGroup(sql`tt_.group_id in ${teacher.groups}`)} or (${tests.createdBy} = ${teacher.id}
          and not ${toGroup(sql`tt_.group_id is not null`)}))`
      : undefined;
    return this.db
      .select()
      .from(tests)
      .where(and(mine, groupId ? toGroup(sql`tt_.group_id = ${groupId}`) : undefined))
      .orderBy(desc(tests.date), desc(tests.createdAt))
      .limit(limit);
  }

  /** Topshirganlar va oʻrtacha foiz; `limit` — ustozga faqat oʻz guruhlari oʻquvchilari. */
  async stats(testIds: readonly string[], limit?: SQL): Promise<Map<string, TestStats>> {
    if (testIds.length === 0) return new Map();
    const ids = [...testIds];
    const percent = sql<string>`coalesce((${testAttempts.result} ->> 'percent')::numeric,
      ${testScoreSql}::numeric * 100.0 / nullif(${testMaxScoreSql}::numeric, 0))`;
    const rows = await this.db
      .select({ testId: testResults.testId, n: count(), avg: avg(percent) })
      .from(testResults)
      .innerJoin(tests, eq(tests.id, testResults.testId))
      .leftJoin(
        testAttempts,
        and(
          eq(testAttempts.testId, testResults.testId),
          eq(testAttempts.studentId, testResults.studentId),
          ne(testAttempts.status, 'started'),
        ),
      )
      .where(
        and(
          inArray(testResults.testId, ids),
          limit ? receives(testResults.testId, testResults.studentId, { limit }) : undefined,
        ),
      )
      .groupBy(testResults.testId);
    return new Map(
      rows.map((r) => [
        r.testId,
        {
          submitted: r.n,
          averagePercent: r.avg === null ? null : Math.round(Number(r.avg) * 10) / 10,
        },
      ]),
    );
  }

  /** Ustozning `today` kungi guruhlaridagi oʻrni. */
  async rolesOf(teacherId: string, today: string): Promise<Map<string, 'main' | 'assistant'>> {
    const rows = await this.db
      .select({ groupId: groupTeachers.groupId, role: groupTeachers.role })
      .from(groupTeachers)
      .where(
        and(
          eq(groupTeachers.teacherId, teacherId),
          sql`${groupTeachers.fromDate} <= ${today}`,
          sql`(${groupTeachers.toDate} is null or ${groupTeachers.toDate} >= ${today})`,
        ),
      );
    return new Map(rows.map((r) => [r.groupId, r.role]));
  }

  /** Tanlash mumkin boʻlgan guruhlar: yakunlanmagan, nom boʻyicha. */
  async groups(scope?: SQL): Promise<{ id: string; name: string }[]> {
    return this.db
      .select({ id: groups.id, name: groups.name })
      .from(groups)
      .where(and(ne(groups.status, 'finished'), scope))
      .orderBy(asc(groups.name));
  }
}
