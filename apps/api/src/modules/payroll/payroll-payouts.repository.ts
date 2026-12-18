import {
  type Database,
  payrollItems,
  type PayrollPayoutRow,
  payrollPayouts,
  payrollRuns,
  type PayrollRunRow,
  type Transaction,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/** BR-50: berilgan oyliklar. Har yozish — hisob qatori qulfi ostida (parallel bosish xavfsiz). */
@Injectable()
export class PayrollPayoutsRepository {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  list(runId: string): Promise<PayrollPayoutRow[]> {
    return this.db
      .select()
      .from(payrollPayouts)
      .where(eq(payrollPayouts.runId, runId))
      .orderBy(asc(payrollPayouts.createdAt));
  }

  /** Hisob qulflanadi va amal shu tranzaksiyada bajariladi; topilmasa — `undefined` bilan. */
  withRun<T>(
    runId: string,
    work: (tx: Transaction, run: PayrollRunRow | undefined) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) => {
      const [run] = await tx
        .select()
        .from(payrollRuns)
        .where(eq(payrollRuns.id, runId))
        .for('update');
      return work(tx, run);
    });
  }

  /** Ustoz → hali berilmagan summa (faqat musbatlari). */
  async leftByTeacher(tx: Transaction, runId: string): Promise<Map<string, bigint>> {
    const paid = tx
      .select({
        teacherId: payrollPayouts.teacherId,
        sum: sql<string>`sum(${payrollPayouts.amount})`.as('paid_sum'),
      })
      .from(payrollPayouts)
      .where(eq(payrollPayouts.runId, runId))
      .groupBy(payrollPayouts.teacherId)
      .as('paid');
    const rows = await tx
      .select({
        teacherId: payrollItems.teacherId,
        left: sql<string>`(sum(${payrollItems.amount}) - coalesce(max(${paid.sum}), 0))::text`,
      })
      .from(payrollItems)
      .leftJoin(paid, eq(paid.teacherId, payrollItems.teacherId))
      .where(eq(payrollItems.runId, runId))
      .groupBy(payrollItems.teacherId);
    return new Map(
      rows.map((r) => [r.teacherId, BigInt(r.left)] as const).filter(([, left]) => left > 0n),
    );
  }

  async insert(
    tx: Transaction,
    v: { runId: string; teacherId: string; amount: bigint; createdBy: string },
  ): Promise<void> {
    await tx.insert(payrollPayouts).values({ ...v, paidOn: this.clock.today() });
  }

  async remove(tx: Transaction, runId: string, id: string): Promise<PayrollPayoutRow | undefined> {
    const [row] = await tx
      .delete(payrollPayouts)
      .where(and(eq(payrollPayouts.id, id), eq(payrollPayouts.runId, runId)))
      .returning();
    return row;
  }

  /** `actorId` — hammasi berildi (PAID); `null` — yana to'lanishi kerak (APPROVED). */
  async setPaid(tx: Transaction, runId: string, actorId: string | null): Promise<void> {
    await tx
      .update(payrollRuns)
      .set(
        actorId
          ? { status: 'paid', paidBy: actorId, paidAt: this.clock.now() }
          : { status: 'approved', paidBy: null, paidAt: null },
      )
      .where(eq(payrollRuns.id, runId));
  }
}
