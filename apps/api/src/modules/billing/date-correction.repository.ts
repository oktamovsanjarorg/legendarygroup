import { Injectable } from '@nestjs/common';
import { invoicePaidSql, invoices, type Transaction } from '@lg/db';
import { and, eq, ne, sql } from 'drizzle-orm';
import type { ActiveEnrollmentInfo } from './billing.types.js';

export interface WrittenLine {
  id: string;
  enrollmentId: string;
  net: bigint;
  /** Ledger'dagi `credit` yozuvlari (BR-5/9) — qator summasi ulardan keyingi net. */
  credit: bigint;
  description: string;
}

/** T-537: sana tuzatishda oy hisobini o'qish (hammasi chaqiruvchi tranzaksiyasida). */
@Injectable()
export class DateCorrectionRepository {
  /** A'zoliklarning shu oydagi o'qish qatorlari (har a'zolikda bittadan). */
  async linesOf(
    tx: Transaction,
    period: string,
    members: readonly ActiveEnrollmentInfo[],
  ): Promise<Map<string, WrittenLine>> {
    const ids = sql.join(
      members.map((m) => sql`${m.enrollmentId}::uuid`),
      sql`, `,
    );
    const rows = await tx.execute<{
      id: string;
      enrollment_id: string;
      net: string;
      credit: string;
      description: string;
    }>(sql`
      SELECT il.id, il.enrollment_id, il.amount::text AS net, il.description,
        (SELECT coalesce(-sum(le.amount), 0) FROM ledger_entries le
          WHERE le.ref_table = 'invoice_lines' AND le.ref_id = il.id
            AND le.entry_type = 'credit')::text AS credit
      FROM invoice_lines il JOIN invoices i ON i.id = il.invoice_id
      WHERE i.period = ${period} AND il.kind = 'tuition' AND il.enrollment_id IN (${ids})
      ORDER BY il.created_at DESC`);
    return new Map(
      rows.map((r) => [
        r.enrollment_id,
        {
          id: r.id,
          enrollmentId: r.enrollment_id,
          net: BigInt(r.net),
          credit: BigInt(r.credit),
          description: r.description,
        },
      ]),
    );
  }

  /** T-539: shu oyda o'quvchining boshqa a'zoliklari qatorlariga qo'llangan BR-5/9 krediti. */
  async creditsElsewhere(
    tx: Transaction,
    at: { studentId: string; period: string },
    members: readonly ActiveEnrollmentInfo[],
  ): Promise<Map<string, bigint>> {
    const own = sql.join(
      members.map((m) => sql`${m.enrollmentId}::uuid`),
      sql`, `,
    );
    const rows = await tx.execute<{ enrollment_id: string; credit: string }>(sql`
      SELECT il.enrollment_id, (SELECT coalesce(-sum(le.amount), 0) FROM ledger_entries le
          WHERE le.ref_table = 'invoice_lines' AND le.ref_id = il.id
            AND le.entry_type = 'credit')::text AS credit
      FROM invoice_lines il JOIN invoices i ON i.id = il.invoice_id
      WHERE i.student_id = ${at.studentId} AND i.period = ${at.period} AND i.status <> 'void'
        AND il.kind = 'tuition' AND il.enrollment_id IS NOT NULL
        AND il.enrollment_id NOT IN (${own})`);
    return new Map(rows.map((r) => [r.enrollment_id, BigInt(r.credit)]));
  }

  /** Oylar bo'yicha hisob summasi (bekor qilingani — yo'q). */
  async monthTotals(tx: Transaction, studentId: string): Promise<Map<string, bigint>> {
    const rows = await tx
      .select({ period: invoices.period, total: invoices.total })
      .from(invoices)
      .where(and(eq(invoices.studentId, studentId), ne(invoices.status, 'void')))
      .orderBy(invoices.period);
    return new Map(rows.map((r) => [r.period, r.total]));
  }

  /** Bo'sh qolgan (summasi ham, to'lovi ham yo'q) hisob — bekor: «to'langan» bo'lib ko'rinmasin. */
  async voidEmpty(tx: Transaction, invoiceId: string): Promise<void> {
    await tx
      .update(invoices)
      .set({ status: 'void' })
      .where(
        and(
          eq(invoices.id, invoiceId),
          eq(invoices.total, 0n),
          sql`${invoicePaidSql(invoices.id)} = 0`,
        ),
      );
  }
}
