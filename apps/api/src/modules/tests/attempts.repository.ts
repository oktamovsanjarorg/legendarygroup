import type { AttemptAnswers, AttemptStatus } from '@lg/contracts';
import {
  type Database,
  enrollments,
  students,
  type TestAttemptRow,
  testAttempts,
  testResults,
  tests,
  type Transaction,
} from '@lg/db';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gte, isNull, lt, lte, or, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { Graded } from './attempts.logic.js';

export interface FinalizeInput {
  attempt: TestAttemptRow;
  status: Exclude<AttemptStatus, 'started'>;
  submittedAt: Date;
  keyVersion: number;
  graded: Graded;
}

/** T-273: o'quvchi urinishlari. Yozuvchi amallar — qulflangan qatorda (`withLocked`), parallel bosish xavfsiz. */
@Injectable()
export class AttemptsRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** O'quvchi `date` kuni guruhda (arxivda emas). */
  async isEnrolled(studentId: string, groupId: string, date: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: enrollments.id })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.studentId, studentId),
          eq(enrollments.groupId, groupId),
          lte(enrollments.startDate, date),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, date)),
          isNull(students.archivedAt),
        ),
      )
      .limit(1);
    return !!row;
  }

  async find(testId: string, studentId: string): Promise<TestAttemptRow | undefined> {
    const [row] = await this.db
      .select()
      .from(testAttempts)
      .where(and(eq(testAttempts.testId, testId), eq(testAttempts.studentId, studentId)));
    return row;
  }

  /** BR-45: bir o'quvchi — bir urinish. Qayta bosilsa mavjudi qaytadi (vaqt qayta boshlanmaydi). */
  async start(
    row: Pick<TestAttemptRow, 'testId' | 'studentId' | 'startedAt' | 'deadlineAt'>,
  ): Promise<TestAttemptRow> {
    await this.db.insert(testAttempts).values(row).onConflictDoNothing();
    const found = await this.find(row.testId, row.studentId);
    if (!found) throw new Error('test_attempts: qator topilmadi');
    return found;
  }

  async withLocked<T>(
    id: string,
    fn: (tx: Transaction, row: TestAttemptRow) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(testAttempts)
        .where(eq(testAttempts.id, id))
        .for('update');
      if (!row) throw new Error('test_attempts: qator topilmadi');
      return fn(tx, row);
    });
  }

  async saveAnswers(
    tx: Transaction,
    id: string,
    patch: { answers: AttemptAnswers; clientSeq: number },
  ): Promise<void> {
    await tx
      .update(testAttempts)
      .set({ ...patch, updatedAt: sql`now()` })
      .where(eq(testAttempts.id, id));
  }

  /** Urinishni yopadi va natijani `test_results`ga yozadi (reyting, «Natijalar», FR-GRD-6 shu jadvaldan). */
  async finalize(tx: Transaction, input: FinalizeInput): Promise<TestAttemptRow> {
    const { attempt, graded } = input;
    const [row] = await tx
      .update(testAttempts)
      .set({
        status: input.status,
        submittedAt: input.submittedAt,
        keyVersion: input.keyVersion,
        result: graded.resultJson,
        updatedAt: sql`now()`,
      })
      .where(eq(testAttempts.id, attempt.id))
      .returning();
    const result = {
      score: graded.score,
      scoreMilli: graded.scoreMilli,
      sectionScores: graded.sectionScores,
    };
    await tx
      .insert(testResults)
      .values({ testId: attempt.testId, studentId: attempt.studentId, ...result })
      .onConflictDoUpdate({
        target: [testResults.testId, testResults.studentId],
        set: { ...result, version: sql`${testResults.version} + 1`, updatedAt: sql`now()` },
      });
    if (!row) throw new Error('test_attempts: qator topilmadi');
    return row;
  }

  /** Sweeper: muddati (yoki test yopilishi) imtiyoz bilan o'tgan, hali ochiq urinishlar. */
  async dueIds(cutoff: Date, limit: number): Promise<string[]> {
    const closesAt = sql`(${tests.settings} ->> 'closesAt')::timestamptz`;
    const rows = await this.db
      .select({ id: testAttempts.id })
      .from(testAttempts)
      .innerJoin(tests, eq(tests.id, testAttempts.testId))
      .where(
        and(
          eq(testAttempts.status, 'started'),
          or(lt(testAttempts.deadlineAt, cutoff), sql`${closesAt} < ${cutoff.toISOString()}`),
        ),
      )
      .orderBy(asc(testAttempts.deadlineAt))
      .limit(limit);
    return rows.map((r) => r.id);
  }
}
