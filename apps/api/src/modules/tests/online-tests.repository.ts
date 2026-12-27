import type { ExpectedAnswer } from '@lg/contracts';
import { type Database, testAnswerKeys, testAttempts, tests, type Transaction } from '@lg/db';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gt, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/** T-272: onlayn test kaliti va urinishlar soni. Kalit faqat shu repo orqali o'qiladi (ADR 0013). */
@Injectable()
export class OnlineTestsRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  async keyCount(testId: string, exec: Database | Transaction = this.db): Promise<number> {
    const [row] = await exec
      .select({ n: sql<number>`count(*)::int` })
      .from(testAnswerKeys)
      .where(eq(testAnswerKeys.testId, testId));
    return row?.n ?? 0;
  }

  async findKey(testId: string): Promise<{ q: number; expected: ExpectedAnswer }[]> {
    return this.db
      .select({ q: testAnswerKeys.q, expected: testAnswerKeys.expected })
      .from(testAnswerKeys)
      .where(eq(testAnswerKeys.testId, testId))
      .orderBy(asc(testAnswerKeys.q));
  }

  /**
   * Kalitni to'liq almashtiradi. Oldin kalit bo'lgan bo'lsa `key_version + 1` (BR-46: topshirilgan urinishlar
   * qayta baholanadi — T-277). Yangi versiya qaytadi.
   */
  async replaceKey(
    testId: string,
    answers: readonly (ExpectedAnswer | null)[],
    exec: Database | Transaction = this.db,
  ): Promise<number> {
    return exec.transaction(async (tx) => {
      const [locked] = await tx
        .select({ keyVersion: tests.keyVersion })
        .from(tests)
        .where(eq(tests.id, testId))
        .for('update');
      const old = await tx
        .delete(testAnswerKeys)
        .where(eq(testAnswerKeys.testId, testId))
        .returning();
      const rows = answers.flatMap((expected, i) =>
        expected ? [{ testId, q: i + 1, expected }] : [],
      );
      if (rows.length) await tx.insert(testAnswerKeys).values(rows);
      const keyVersion = (locked?.keyVersion ?? 1) + (old.length ? 1 : 0);
      if (old.length) await tx.update(tests).set({ keyVersion }).where(eq(tests.id, testId));
      return keyVersion;
    });
  }

  /** Savollar soni kamaysa ortiqcha kalit qatorlari o'chiriladi. */
  async trimKey(
    testId: string,
    questionCount: number,
    exec: Database | Transaction = this.db,
  ): Promise<void> {
    await exec
      .delete(testAnswerKeys)
      .where(and(eq(testAnswerKeys.testId, testId), gt(testAnswerKeys.q, questionCount)));
  }

  async hasAttempts(testId: string, exec: Database | Transaction = this.db): Promise<boolean> {
    const [row] = await exec
      .select({ id: testAttempts.id })
      .from(testAttempts)
      .where(eq(testAttempts.testId, testId))
      .limit(1);
    return !!row;
  }
}
