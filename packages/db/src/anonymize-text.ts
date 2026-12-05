import { sql } from 'drizzle-orm';
import type { Transaction } from './client.js';

/**
 * T-018: erkin matn va texnik izlar — ism, telefon, sabab, izoh shu yerda yashaydi.
 * Staging uchun mazmun kerak emas: NOT NULL ustunlar — belgi, qolgani — NULL.
 */
const PLACEHOLDER = '[anonim]';

const TEXT_UPDATES = [
  sql`UPDATE teacher_comments SET text = ${PLACEHOLDER}`,
  sql`UPDATE attendance SET note = NULL WHERE note IS NOT NULL`,
  sql`UPDATE ticket_messages SET text = ${PLACEHOLDER}, file_url = NULL`,
  sql`UPDATE feedbacks SET text = ${PLACEHOLDER}, client_context = NULL`,
  sql`UPDATE notifications SET body = ${PLACEHOLDER}, payload = '{}'::jsonb, failed_reason = NULL`,
  sql`UPDATE announcements SET body = ${PLACEHOLDER}, file_url = NULL`,
  sql`UPDATE announcement_recipients SET recipient_name = ${PLACEHOLDER}, recipient_phone = NULL`,
  sql`UPDATE absence_notices SET reason = ${PLACEHOLDER}`,
  sql`UPDATE approval_requests SET reason = ${PLACEHOLDER}, decision_note = NULL`,
  sql`UPDATE enrollments SET end_note = NULL WHERE end_note IS NOT NULL`,
  sql`UPDATE enrollment_freezes SET reason = ${PLACEHOLDER}`,
  sql`UPDATE expenses SET note = NULL WHERE note IS NOT NULL`,
  sql`UPDATE payroll_items SET note = NULL WHERE note IS NOT NULL`,
  sql`UPDATE teacher_advances SET note = NULL WHERE note IS NOT NULL`,
  sql`UPDATE cash_closings SET note = NULL WHERE note IS NOT NULL`,
  // Javob tanalari (o'quvchi, to'lov) — kesh, kerak emas.
  sql`DELETE FROM idempotency_keys`,
];

/**
 * O'zgarmas jadvallar (`forbid_mutation()`): faqat shu tranzaksiya ichida trigger o'chiriladi va
 * oxirida qayta yoqiladi (xato bo'lsa — rollback, holat o'zgarmaydi). Egasi huquqi kerak.
 */
const IMMUTABLE_UPDATES: readonly [string, ReturnType<typeof sql>][] = [
  [
    'audit_logs',
    sql`UPDATE audit_logs SET before = NULL, after = NULL, ip = NULL, user_agent = NULL`,
  ],
  ['receipt_cancellations', sql`UPDATE receipt_cancellations SET reason = ${PLACEHOLDER}`],
];

export async function anonymizeFreeText(tx: Transaction): Promise<void> {
  for (const q of TEXT_UPDATES) await tx.execute(q);
  for (const [table, q] of IMMUTABLE_UPDATES) {
    await tx.execute(sql.raw(`ALTER TABLE ${table} DISABLE TRIGGER USER`));
    await tx.execute(q);
    await tx.execute(sql.raw(`ALTER TABLE ${table} ENABLE TRIGGER USER`));
  }
}
