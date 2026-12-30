import { type Database, invoiceLines, lineAllocatedSql } from '@lg/db';
import { eq } from 'drizzle-orm';

/** Har qatorga taqsimlangan pul (bekor qilingan chek hisobga kirmaydi). */
export async function findLinePaid(db: Database, invoiceId: string): Promise<Map<string, string>> {
  const rows = await db
    .select({ id: invoiceLines.id, paid: lineAllocatedSql(invoiceLines.id) })
    .from(invoiceLines)
    .where(eq(invoiceLines.invoiceId, invoiceId));
  return new Map(rows.map((r) => [r.id, String(r.paid)]));
}
