import { Inject, Injectable } from '@nestjs/common';
import type { Database, Transaction } from '@lg/db';
import { sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/**
 * T-233 (BR-39, Q-134): hisobdan chiqarilgan oxirgi oy — «yopiq». Manba — hisobdan chiqarish
 * auditi (o'zgarmas, shu tranzaksiyada yoziladi), alohida sozlama bilan ajralib qolmaydi.
 * Oy qayta ochilsa (T-525, `billing.month.reopen`) — undan oldingi oy yopiq qoladi, keyingi
 * hisobdan chiqarishlar yana hisobga olinadi. Yopiq oyga yangi hisob qatori yozilmaydi:
 * boshqalarniki 0, keyin qo'shilgan qarzdor bo'lmasin.
 */
@Injectable()
export class ClosedMonthRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** `YYYY-MM` yoki `null` (hech qachon hisobdan chiqarilmagan). */
  async through(client: Database | Transaction = this.db): Promise<string | null> {
    const [row] = await client.execute<{ through: string | null }>(sql`
      WITH reopened AS (
        SELECT at, after->>'closedThrough' AS through FROM audit_logs
        WHERE action = 'billing.month.reopen' ORDER BY at DESC LIMIT 1)
      SELECT max(x.through) AS through FROM (
        SELECT after->>'throughPeriod' AS through FROM audit_logs
        WHERE action = 'billing.debt.write_off'
          AND at > coalesce((SELECT at FROM reopened), '-infinity'::timestamptz)
        UNION ALL SELECT through FROM reopened) x`);
    return row?.through ?? null;
  }

  async isClosed(period: string, client: Database | Transaction = this.db): Promise<boolean> {
    const through = await this.through(client);
    return through !== null && period <= through;
  }

  /**
   * To'lov yopgan qatorlardan oy yopilishidan oldin yozilganlari. Keyin ataylab kiritilgan eski
   * qarz (T-145) kirmaydi — u yopilishda kechirilmagan.
   */
  async settledLineIds(tx: Transaction, paymentId: string): Promise<Set<string>> {
    const rows = await tx.execute<{ id: string }>(sql`
      SELECT il.id FROM payment_allocations pa
      JOIN invoice_lines il ON il.id = pa.invoice_line_id
      JOIN invoices i ON i.id = il.invoice_id
      WHERE pa.payment_id = ${paymentId} AND EXISTS (
        SELECT 1 FROM audit_logs a
        WHERE a.action = 'billing.debt.write_off'
          AND a.after->>'throughPeriod' >= i.period AND a.at > il.created_at)`);
    return new Set(rows.map((r) => r.id));
  }

  /**
   * Oy yopish va storno bir-birini kutadi: aks holda yopilish paytidagi storno yopiq oyni
   * ko'rmaydi, yopilish esa qaytgan qarzni. O'quvchi qulfidan oldin olinadi (deadlock yo'q).
   */
  async lock(tx: Transaction, mode: 'closing' | 'storno'): Promise<void> {
    const key = sql`hashtext('billing.closed_month')`;
    await tx.execute(
      mode === 'closing'
        ? sql`SELECT pg_advisory_xact_lock(${key})`
        : sql`SELECT pg_advisory_xact_lock_shared(${key})`,
    );
  }
}
