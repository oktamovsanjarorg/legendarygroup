import { exactScore } from '@lg/domain';
import type { AttemptAnswers, AttemptStatus } from '@lg/contracts';
import {
  type Database,
  students,
  type TestAttemptRow,
  testAttempts,
  testResults,
  tests,
  type Transaction,
} from '@lg/db';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, inArray, isNull, lt, or, type SQL, sql } from 'drizzle-orm';
import { studentNotArchived } from '../../common/db/archive.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { OutboxService } from '../outbox/index.js';
import type { Graded } from './attempts.logic.js';
import { receives } from './test-targets.repository.js';

export interface FinalizeInput {
  attempt: TestAttemptRow;
  status: Exclude<AttemptStatus, 'started'>;
  submittedAt: Date;
  /** Yozilgan vaqt: `submittedAt` kech yopilganda oʻtmishda boʻladi, «yangi natija» esa shu vaqtdan sanaladi. */
  now: Date;
  keyVersion: number;
  graded: Graded;
}

/** T-273: o'quvchi urinishlari. Yozuvchi amallar — qulflangan qatorda (`withLocked`), parallel bosish xavfsiz. */
@Injectable()
export class AttemptsRepository {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  /**
   * T-275: o'quvchiga berilgan onlayn testlar (guruhi yoki o'zi tanlangan) va uning urinishlari. Har test bir marta;
   * arxivdagi o'quvchida — bo'sh.
   */
  async myTests(studentId: string, date: string) {
    return this.db
      .select({ test: tests, attempt: testAttempts })
      .from(tests)
      .leftJoin(
        testAttempts,
        and(eq(testAttempts.testId, tests.id), eq(testAttempts.studentId, studentId)),
      )
      .where(
        and(
          eq(tests.mode, 'online'),
          receives(tests.id, studentId, { window: { from: date, to: date } }),
          studentNotArchived(sql`${studentId}`),
        ),
      )
      .orderBy(desc(tests.date))
      .limit(100);
  }

  async find(
    testId: string,
    studentId: string,
    exec: Database | Transaction = this.db,
  ): Promise<TestAttemptRow | undefined> {
    const [row] = await exec
      .select()
      .from(testAttempts)
      .where(and(eq(testAttempts.testId, testId), eq(testAttempts.studentId, studentId)));
    return row;
  }

  /** BR-45: bir o'quvchi — bir urinish. Qayta bosilsa mavjudi qaytadi (vaqt qayta boshlanmaydi). */
  async start(
    row: Pick<TestAttemptRow, 'testId' | 'studentId' | 'startedAt' | 'deadlineAt'>,
    exec: Database | Transaction = this.db,
  ): Promise<TestAttemptRow> {
    await exec.insert(testAttempts).values(row).onConflictDoNothing();
    const found = await this.find(row.testId, row.studentId, exec);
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
        // Topshirish bilan birga kelgan oxirgi javoblar ham: ball shulardan, qayta baholash ham shulardan.
        answers: attempt.answers,
        submittedAt: input.submittedAt,
        keyVersion: input.keyVersion,
        result: graded.resultJson,
        raschScore: null,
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
      .values({
        testId: attempt.testId,
        studentId: attempt.studentId,
        createdAt: input.now,
        ...result,
      })
      .onConflictDoUpdate({
        target: [testResults.testId, testResults.studentId],
        set: { ...result, version: sql`${testResults.version} + 1`, updatedAt: sql`now()` },
      });
    if (!row) throw new Error('test_attempts: qator topilmadi');
    await this.outbox.publish('OnlineTestAttemptClosed', { testId: attempt.testId }, tx);
    return row;
  }

  /**
   * T-260: oʻquvchining eng soʻnggi topshirgan onlayn testi (ota-ona «Asosiy»). Exceldan kelgan qogʻoz test — faqat
   * xodim yuborgandan keyin (T-586).
   */
  async lastFinished(studentId: string) {
    const [row] = await this.db
      .select({ test: tests, attempt: testAttempts })
      .from(testAttempts)
      .innerJoin(tests, eq(tests.id, testAttempts.testId))
      .where(
        and(
          eq(testAttempts.studentId, studentId),
          inArray(testAttempts.status, ['submitted', 'expired']),
          or(sql`${tests.settings} ->> 'paper' is null`, eq(tests.status, 'published')),
        ),
      )
      .orderBy(desc(testAttempts.submittedAt))
      .limit(1);
    return row;
  }

  /**
   * T-535: farzand bilan bir guruhdoshlarning yopilgan urinishlari (oʻziniki ham). Test faqat tanlangan
   * oʻquvchilarga berilgan boʻlsa — boʻsh: solishtiradigan guruh yoʻq.
   */
  async finishedPeers(
    testId: string,
    studentId: string,
  ): Promise<Pick<TestAttemptRow, 'result' | 'answers'>[]> {
    return this.db
      .select({ result: testAttempts.result, answers: testAttempts.answers })
      .from(testAttempts)
      .where(
        and(
          eq(testAttempts.testId, testId),
          inArray(testAttempts.status, ['submitted', 'expired']),
          sql`exists (select 1 from test_targets tt_
            join enrollments own_ on own_.group_id = tt_.group_id and own_.student_id = ${studentId}
            join enrollments peer_ on peer_.group_id = tt_.group_id
              and peer_.student_id = ${testAttempts.studentId}
            where tt_.test_id = ${testId})`,
        ),
      );
  }

  /** T-278: tahlil uchun yopilgan urinishlar (natija va javoblar). */
  async finished(testId: string): Promise<Pick<TestAttemptRow, 'result' | 'answers'>[]> {
    return this.db
      .select({ result: testAttempts.result, answers: testAttempts.answers })
      .from(testAttempts)
      .where(
        and(
          eq(testAttempts.testId, testId),
          inArray(testAttempts.status, ['submitted', 'expired']),
        ),
      );
  }

  /** T-281: yopilgan urinishlar natijasi va o'quvchi ismi (Rasch uchun). */
  async finishedWithNames(
    testId: string,
    limit?: SQL,
  ): Promise<
    (Pick<TestAttemptRow, 'studentId' | 'result' | 'raschScore'> & { studentName: string | null })[]
  > {
    return this.db
      .select({
        studentId: testAttempts.studentId,
        studentName: students.fullName,
        result: testAttempts.result,
        raschScore: testAttempts.raschScore,
      })
      .from(testAttempts)
      .innerJoin(students, eq(students.id, testAttempts.studentId))
      .where(
        and(
          eq(testAttempts.testId, testId),
          inArray(testAttempts.status, ['submitted', 'expired']),
          limit ? receives(testId, testAttempts.studentId, { limit }) : undefined,
        ),
      )
      .orderBy(asc(students.fullName));
  }

  /** T-279: test boʻyicha har oʻquvchining urinishi (ustoz roʻyxati uchun). */
  async forTest(
    testId: string,
  ): Promise<Pick<TestAttemptRow, 'studentId' | 'status' | 'answers' | 'result'>[]> {
    return this.db
      .select({
        studentId: testAttempts.studentId,
        status: testAttempts.status,
        answers: testAttempts.answers,
        result: testAttempts.result,
      })
      .from(testAttempts)
      .where(eq(testAttempts.testId, testId));
  }

  /** T-277: kalitning eski versiyasi bilan baholangan yopilgan urinishlar. */
  async staleIds(testId: string, keyVersion: number): Promise<string[]> {
    const rows = await this.db
      .select({ id: testAttempts.id })
      .from(testAttempts)
      .where(
        and(
          eq(testAttempts.testId, testId),
          inArray(testAttempts.status, ['submitted', 'expired']),
          or(isNull(testAttempts.keyVersion), lt(testAttempts.keyVersion, keyVersion)),
        ),
      );
    return rows.map((r) => r.id);
  }

  /**
   * T-277: yangi kalit bilan natija. Ball o'zgarmasa `test_results` tegilmaydi (versiya oshmaydi);
   * o'zgarsa yangilanadi va oldingi ball qaytadi (audit va xabar uchun).
   */
  async regrade(
    tx: Transaction,
    attempt: TestAttemptRow,
    keyVersion: number,
    graded: Graded,
  ): Promise<{ before: number | null; changed: boolean }> {
    await tx
      .update(testAttempts)
      .set({ keyVersion, result: graded.resultJson, raschScore: null, updatedAt: sql`now()` })
      .where(eq(testAttempts.id, attempt.id));
    const [old] = await tx
      .select({ score: testResults.score, scoreMilli: testResults.scoreMilli })
      .from(testResults)
      .where(
        and(eq(testResults.testId, attempt.testId), eq(testResults.studentId, attempt.studentId)),
      );
    const before = old ? exactScore(old.score, old.scoreMilli) : null;
    if (old && old.scoreMilli === graded.scoreMilli) return { before, changed: false };
    await tx
      .update(testResults)
      .set({
        score: graded.score,
        scoreMilli: graded.scoreMilli,
        sectionScores: graded.sectionScores,
        version: sql`${testResults.version} + 1`,
        updatedAt: sql`now()`,
      })
      .where(
        and(eq(testResults.testId, attempt.testId), eq(testResults.studentId, attempt.studentId)),
      );
    return { before, changed: true };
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
