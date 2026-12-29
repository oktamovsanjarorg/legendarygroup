import { Inject, Injectable } from '@nestjs/common';
import {
  type Database,
  enrollments,
  groups,
  students,
  teacherComments,
  tests,
  testResults,
  testTargets,
  users,
  testMaxScoreSql,
  testScoreSql,
} from '@lg/db';
import { tashkentDayRange } from '@lg/domain';
import { and, asc, eq, gte, isNull, lt, lte, or, type SQL } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { GroupScope } from '../org/index.js';
import { receives } from '../tests/index.js';
import type { IndividualTest } from './student-tests.logic.js';
import type { Period } from './results.repository.js';

/** O'quvchi hisoboti va test tafsiloti uchun so'rovlar (T-211). */
@Injectable()
export class ResultsDetailRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** O'quvchi davrda a'zo bo'lgan guruhlar (scope bilan). */
  async groupsOfStudent(studentId: string, p: Period, scope: GroupScope): Promise<string[]> {
    const own = and(
      eq(enrollments.studentId, studentId),
      lte(enrollments.startDate, p.to),
      or(isNull(enrollments.endDate), gte(enrollments.endDate, p.from)),
    ) as SQL;
    const rows = await this.db
      .selectDistinct({ id: groups.id })
      .from(enrollments)
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(scope.kind === 'all' ? own : and(own, scope.where));
    return rows.map((r) => r.id);
  }

  async student(studentId: string) {
    const [row] = await this.db
      .select({ id: students.id, code: students.code, fullName: students.fullName })
      .from(students)
      .where(eq(students.id, studentId));
    return row ?? null;
  }

  /** Ustoz izohlari; ota-ona/o'quvchiga — faqat `guardian` ko'rinishdagilari (T-301). */
  async comments(studentId: string, p: Period, guardianOnly: boolean) {
    const conds = [
      eq(teacherComments.studentId, studentId),
      gte(teacherComments.createdAt, tashkentDayRange(p.from).start),
      lt(teacherComments.createdAt, tashkentDayRange(p.to).end),
    ];
    if (guardianOnly) conds.push(eq(teacherComments.visibility, 'guardian'));
    return this.db
      .select({
        groupId: teacherComments.groupId,
        at: teacherComments.createdAt,
        text: teacherComments.text,
        author: users.fullName,
      })
      .from(teacherComments)
      .innerJoin(users, eq(users.id, teacherComments.createdBy))
      .where(and(...conds))
      .orderBy(asc(teacherComments.createdAt));
  }

  /** Test natijalari; `limit` — ustozga faqat oʻz guruhlari oʻquvchilari (`TestAccess.limit`). */
  testRows(testId: string, limit?: SQL) {
    return this.db
      .select({
        studentId: testResults.studentId,
        code: students.code,
        fullName: students.fullName,
        score: testScoreSql,
        sections: testResults.sectionScores,
      })
      .from(testResults)
      .innerJoin(students, eq(students.id, testResults.studentId))
      .where(
        and(
          eq(testResults.testId, testId),
          isNull(students.archivedAt),
          limit ? receives(testId, testResults.studentId, { limit }) : undefined,
        ),
      );
  }

  /** T-535: oʻquvchiga alohida berilgan, eʼlon qilingan testlar; `createdBy` — ustozga faqat oʻzi berganlari. */
  individualTests(studentId: string, p: Period, createdBy?: string): Promise<IndividualTest[]> {
    return this.db
      .select({
        id: tests.id,
        title: tests.title,
        date: tests.date,
        maxScore: testMaxScoreSql,
        score: testScoreSql,
      })
      .from(testTargets)
      .innerJoin(tests, eq(tests.id, testTargets.testId))
      .leftJoin(
        testResults,
        and(eq(testResults.testId, tests.id), eq(testResults.studentId, studentId)),
      )
      .where(
        and(
          eq(testTargets.studentId, studentId),
          eq(tests.status, 'published'),
          gte(tests.date, p.from),
          lte(tests.date, p.to),
          createdBy ? eq(tests.createdBy, createdBy) : undefined,
        ),
      )
      .orderBy(asc(tests.date), asc(tests.title));
  }
}
