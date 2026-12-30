import {
  type Database,
  type ImportRow,
  imports,
  type NewImportRow,
  type NewTestRow,
  students,
  type TestResultRow,
  testMaxScoreSql,
  testScoreSql,
  testResults,
  type TestRow,
  tests,
  testTargets,
  type Transaction,
} from '@lg/db';
import type { TestSectionScore, TestTargets } from '@lg/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, type SQL, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { type Clock, scoreColumns } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { legacyGroupId, receives, TestTargetsRepository } from './test-targets.repository.js';

@Injectable()
export class TestsRepository {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(TestTargetsRepository) private readonly targets: TestTargetsRepository,
  ) {}

  /** Test va uning oluvchilari — bitta tranzaksiyada. Shu ID bilan test bor boʻlsa — `undefined`. */
  async createTest(
    tx: Transaction,
    data: Omit<NewTestRow, 'groupId'>,
    targets: TestTargets,
  ): Promise<TestRow | undefined> {
    const [row] = await tx
      .insert(tests)
      .values({ ...data, groupId: legacyGroupId(targets) })
      .onConflictDoNothing({ target: tests.id })
      .returning();
    if (row) await this.targets.insert(tx, row.id, targets);
    return row;
  }

  transaction<T>(run: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.db.transaction(run);
  }

  /** Qatorni qulflab oʻqiydi: ikki marta bosilgan «Yuborish» bir marta bajariladi. */
  async lockTest(tx: Transaction, id: string): Promise<TestRow | undefined> {
    const [row] = await tx.select().from(tests).where(eq(tests.id, id)).for('update');
    return row;
  }

  async updateTest(
    id: string,
    patch: Partial<NewTestRow>,
    exec: Database | Transaction = this.db,
  ): Promise<TestRow | undefined> {
    const [row] = await exec
      .update(tests)
      .set({ ...patch, updatedAt: this.clock.now() })
      .where(eq(tests.id, id))
      .returning();
    return row;
  }

  async findTestById(id: string): Promise<TestRow | undefined> {
    const [row] = await this.db.select().from(tests).where(eq(tests.id, id));
    return row;
  }

  async findTestsByGroupId(groupId: string): Promise<Array<TestRow & { resultsCount: number }>> {
    const resultsCount = this.db
      .select({ testId: testResults.testId, n: sql<number>`count(*)::int`.as('n') })
      .from(testResults)
      .groupBy(testResults.testId)
      .as('rc');
    const rows = await this.db
      .select({ test: tests, n: resultsCount.n })
      .from(tests)
      .leftJoin(resultsCount, eq(resultsCount.testId, tests.id))
      .innerJoin(
        testTargets,
        and(eq(testTargets.testId, tests.id), eq(testTargets.groupId, groupId)),
      )
      .orderBy(desc(tests.date));
    return rows.map((r) => ({ ...r.test, resultsCount: r.n ?? 0 }));
  }

  /** `limit` — ustozga faqat oʻz guruhlari oʻquvchilari (`TestAccess.limit`). */
  async findTestResultsWithStudents(
    testId: string,
    limit?: SQL,
  ): Promise<
    Array<
      TestResultRow & {
        studentName: string;
        studentCode: number;
      }
    >
  > {
    const rows = await this.db
      .select({
        id: testResults.id,
        testId: testResults.testId,
        studentId: testResults.studentId,
        score: testScoreSql,
        scoreMilli: testResults.scoreMilli,
        sectionScores: testResults.sectionScores,
        version: testResults.version,
        clientMutationId: testResults.clientMutationId,
        createdAt: testResults.createdAt,
        updatedAt: testResults.updatedAt,
        studentName: students.fullName,
        studentCode: students.code,
      })
      .from(testResults)
      .innerJoin(students, eq(testResults.studentId, students.id))
      .where(
        and(
          eq(testResults.testId, testId),
          limit ? receives(testId, testResults.studentId, { limit }) : undefined,
        ),
      )
      .orderBy(students.code);

    return rows;
  }

  async upsertResultsBatch(
    items: Array<{
      testId: string;
      studentId: string;
      score: number;
      sectionScores: unknown;
      clientMutationId?: string;
    }>,
    exec: Database | Transaction = this.db,
  ): Promise<TestResultRow[]> {
    if (items.length === 0) return [];

    return exec.transaction(async (tx) => {
      const saved: TestResultRow[] = [];
      for (const item of items) {
        const exact = scoreColumns(item.score);
        const [row] = await tx
          .insert(testResults)
          .values({
            testId: item.testId,
            studentId: item.studentId,
            ...exact,
            sectionScores: item.sectionScores as TestSectionScore[],
            clientMutationId: item.clientMutationId,
          })
          .onConflictDoUpdate({
            target: [testResults.testId, testResults.studentId],
            set: {
              ...exact,
              sectionScores: item.sectionScores as TestSectionScore[],
              version: sql`${testResults.version} + 1`,
              clientMutationId: item.clientMutationId,
              updatedAt: this.clock.now(),
            },
          })
          .returning();
        if (row) saved.push(row);
      }
      return saved;
    });
  }

  async findStudentTestHistory(studentId: string): Promise<
    Array<
      TestResultRow & {
        testTitle: string;
        testDate: string;
        maxScore: number;
        publishedAt: Date | null;
      }
    >
  > {
    const rows = await this.db
      .select({
        id: testResults.id,
        testId: testResults.testId,
        studentId: testResults.studentId,
        score: testScoreSql,
        scoreMilli: testResults.scoreMilli,
        sectionScores: testResults.sectionScores,
        version: testResults.version,
        clientMutationId: testResults.clientMutationId,
        createdAt: testResults.createdAt,
        updatedAt: testResults.updatedAt,
        testTitle: tests.title,
        testDate: tests.date,
        maxScore: testMaxScoreSql,
        publishedAt: tests.publishedAt,
      })
      .from(testResults)
      .innerJoin(tests, eq(testResults.testId, tests.id))
      .where(and(eq(testResults.studentId, studentId), eq(tests.status, 'published')))
      .orderBy(desc(tests.date));

    return rows;
  }

  async recordImport(data: NewImportRow): Promise<ImportRow> {
    const [row] = await this.db.insert(imports).values(data).returning();
    if (!row) throw new Error('IMPORT_LOG_FAILED');
    return row;
  }
}
