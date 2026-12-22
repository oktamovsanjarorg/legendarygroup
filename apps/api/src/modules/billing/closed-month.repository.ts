import { Inject, Injectable } from '@nestjs/common';
import { type Database, type Transaction } from '@lg/db';
import { sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/**
 * T-233 (BR-39, Q-134): hisobdan chiqarilgan oxirgi oy — «yopiq». Manba — hisobdan chiqarish
 * auditi (o'zgarmas, shu tranzaksiyada yoziladi), alohida sozlama bilan ajralib qolmaydi.
 * Oy qayta ochilsa (T-525, `billing.month.reopen`) — undan oldingi oy yopiq qoladi, keyingi
 * hisobdan chiqarishlar yana hisobga olinadi. Yopiq oyga yangi hisob qatori yozilmaydi: boshqalarniki 0, keyin qo'shilgan qarzdor bo'lmasin.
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
}
