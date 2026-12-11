import { Inject, Injectable } from '@nestjs/common';
import { auditLogs, type Database, type Transaction } from '@lg/db';
import { eq, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/**
 * T-233 (BR-39, Q-134): hisobdan chiqarilgan oxirgi oy — «yopiq». Manba — hisobdan chiqarish
 * auditi (o'zgarmas, shu tranzaksiyada yoziladi), alohida sozlama bilan ajralib qolmaydi.
 * Yopiq oyga yangi hisob qatori yozilmaydi: boshqalarniki 0, keyin qo'shilgan qarzdor bo'lmasin.
 */
@Injectable()
export class ClosedMonthRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** `YYYY-MM` yoki `null` (hech qachon hisobdan chiqarilmagan). */
  async through(client: Database | Transaction = this.db): Promise<string | null> {
    const [row] = await client
      .select({ through: sql<string | null>`max(${auditLogs.after}->>'throughPeriod')` })
      .from(auditLogs)
      .where(eq(auditLogs.action, 'billing.debt.write_off'));
    return row?.through ?? null;
  }

  async isClosed(period: string, client: Database | Transaction = this.db): Promise<boolean> {
    const through = await this.through(client);
    return through !== null && period <= through;
  }
}
