import { Inject, Injectable } from '@nestjs/common';
import { type Database, invoicePaidSql, invoices, type Transaction } from '@lg/db';
import { computeInvoiceTotal } from '@lg/domain';
import { eq, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { DiscountsRepository } from './discounts.repository.js';

/** To'lanmagan qoldig'i bor hisob qatori (BR-39 — hisobdan chiqarish nomzodi). */
export interface WriteOffLine {
  lineId: string;
  invoiceId: string;
  studentId: string;
  branchId: string;
  fullName: string;
  period: string;
  amount: bigint;
  outstanding: bigint;
}

interface LineRow extends Record<string, unknown> {
  line_id: string;
  invoice_id: string;
  student_id: string;
  branch_id: string;
  full_name: string;
  period: string;
  amount: string;
  allocated: string;
}

/**
 * BR-39: tanlangan oygacha (shu oy ham) to'lanmagan qoldiq. "To'langan" — yagona ta'rif
 * (`@lg/db` billing-sql): storno qilingan to'lov taqsimoti hisobga olinmaydi.
 */
@Injectable()
export class DebtWriteOffRepository {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(DiscountsRepository) private readonly lines: DiscountsRepository,
  ) {}

  async outstandingLines(
    throughPeriod: string,
    client: Database | Transaction = this.db,
    studentIds?: readonly string[],
  ): Promise<WriteOffLine[]> {
    const only =
      studentIds === undefined
        ? sql``
        : sql`AND i.student_id IN (${sql.join(
            studentIds.map((id) => sql`${id}::uuid`),
            sql`, `,
          )})`;
    const rows = await client.execute<LineRow>(sql`
      SELECT * FROM (
        SELECT il.id AS line_id, i.id AS invoice_id, i.student_id, i.branch_id,
               s.full_name, i.period, il.amount::text AS amount,
               (SELECT coalesce(sum(pa.amount), 0) FROM payment_allocations pa
                 WHERE pa.invoice_line_id = il.id
                   AND NOT EXISTS (SELECT 1 FROM payments r WHERE r.reversal_of = pa.payment_id)
               )::text AS allocated
        FROM invoice_lines il
        JOIN invoices i ON i.id = il.invoice_id
        JOIN students s ON s.id = i.student_id
        WHERE i.status <> 'void' AND i.period <= ${throughPeriod} AND il.amount > 0 ${only}
      ) x
      WHERE x.amount::bigint > x.allocated::numeric
      ORDER BY x.full_name, x.student_id, x.period, x.line_id
    `);
    return rows.map((r) => ({
      lineId: r.line_id,
      invoiceId: r.invoice_id,
      studentId: r.student_id,
      branchId: r.branch_id,
      fullName: r.full_name,
      period: r.period,
      amount: BigInt(r.amount),
      outstanding: BigInt(r.amount) - BigInt(r.allocated),
    }));
  }

  /**
   * Qator summasi to'langan qismigacha tushiriladi (BR-8 bilan bir xil yo'l: qator o'chirilmaydi,
   * manfiy qator qo'shilmaydi) va ledger'ga teskari `write_off` yozuvi qo'shiladi.
   */
  private async writeOffLine(tx: Transaction, l: WriteOffLine): Promise<void> {
    await this.lines.setInvoiceLineAmount(l.lineId, l.amount - l.outstanding, tx);
    await this.lines.insertLedgerEntry(
      {
        branchId: l.branchId,
        studentId: l.studentId,
        entryType: 'write_off',
        amount: -l.outstanding,
        refTable: 'invoice_lines',
        refId: l.lineId,
      },
      tx,
    );
  }

  async writeOffLines(tx: Transaction, lines: readonly WriteOffLine[]): Promise<void> {
    for (const l of lines) await this.writeOffLine(tx, l);
    for (const id of new Set(lines.map((l) => l.invoiceId))) await this.refreshInvoice(tx, id);
  }

  /** Hisob summasi qatorlardan qayta hisoblanadi; bo'sh va to'lovsiz qolsa — bekor (void). */
  private async refreshInvoice(tx: Transaction, invoiceId: string): Promise<void> {
    const total = computeInvoiceTotal(await this.lines.findInvoiceLines(invoiceId, tx));
    await this.lines.updateInvoiceTotal(invoiceId, total, tx);
    if (total !== 0n) return;
    const [row] = await tx
      .select({ paid: invoicePaidSql(invoices.id) })
      .from(invoices)
      .where(eq(invoices.id, invoiceId));
    if (BigInt(row?.paid ?? '0') === 0n)
      await tx.update(invoices).set({ status: 'void' }).where(eq(invoices.id, invoiceId));
  }
}
