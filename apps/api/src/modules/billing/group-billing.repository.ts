import { type Database, enrollments, groups, lessons, type Transaction } from '@lg/db';
import { addDays } from '@lg/domain';
import { and, eq, gte, isNull, lte, ne, or, type SQL, sql } from 'drizzle-orm';

/** Q-102: to'xtatilgan va oy boshlanishidan oldin yakunlangan guruhga hisob yozilmaydi. */
export const billableGroup = (monthStart: string | SQL) =>
  and(
    ne(groups.status, 'paused'),
    or(ne(groups.status, 'finished'), isNull(groups.endDate), gte(groups.endDate, monthStart)),
  );

/**
 * Q-103: oy o'rtasida ko'chirilgan — shu oy eski guruhda to'liq hisoblangan (BR-4), yangi guruh
 * qatori keyingi oydan. Aks holda oldindan rejalangan ko'chirishda oy ikki marta yozilardi.
 */
export const notTransferredIn = (monthStart: string | SQL) => sql`not (
  ${enrollments.startDate} > ${monthStart} and exists (
    select 1 from ${enrollments} prev
    where prev.student_id = ${enrollments.studentId}
      and prev.end_reason = 'transferred'
      and prev.end_date = ${enrollments.startDate} - 1
      and prev.end_date >= ${monthStart}))`;

/** Davrdagi rejali darslar soni (BR-3 proporsiyasi uchun). */
export async function countPlannedLessons(
  client: Database | Transaction,
  groupId: string,
  fromDate: string,
  toDate: string,
): Promise<number> {
  const [row] = await client
    .select({ count: sql<number>`count(*)::int` })
    .from(lessons)
    .where(
      and(
        eq(lessons.groupId, groupId),
        eq(lessons.kind, 'regular'),
        gte(lessons.date, fromDate),
        lte(lessons.date, toDate),
      ),
    );
  return row?.count ?? 0;
}

/** Guruhning shu kundan oy oxirigacha a'zoliklari: keyinroq boshlanadigani ham (T-542). */
export async function openEnrollmentIds(
  tx: Transaction,
  groupId: string,
  on: string,
): Promise<string[]> {
  const monthEnd = addDays(`${addDays(`${on.slice(0, 7)}-28`, 4).slice(0, 7)}-01`, -1);
  const rows = await tx
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.groupId, groupId),
        lte(enrollments.startDate, monthEnd),
        or(isNull(enrollments.endDate), gte(enrollments.endDate, on)),
      ),
    );
  return rows.map((r) => r.id);
}

/**
 * Ko'chirish bog'lanishlari (eski a'zolik → yangisi) — ko'chirish auditidan. Sana mosligi yetmaydi:
 * o'sha kuni alohida boshqa guruhga ham yozilgan yoki ko'chish kuni tuzatilgan bo'lishi mumkin.
 */
const TRANSFER_LINKS = sql`link AS (
  SELECT (a.after->>'fromEnrollmentId')::uuid AS from_id, a.entity_id::uuid AS to_id
  FROM audit_logs a WHERE a.entity = 'enrollment' AND a.action = 'enrollment.transfer')`;

/**
 * T-531 (BR-4, Q-103): shu oy hisobida o'qish qatori bor a'zoliklar va ko'chirish zanjiri bo'yicha
 * ularga bog'langanlari (ikki tomonga). Ko'chgan oy bitta: zanjirda bittasi yozilgan — qolgani yo'q.
 */
export async function billedChains(
  client: Database | Transaction,
  period: string,
  studentId?: string,
): Promise<{ studentId: string; enrollmentId: string }[]> {
  const own = studentId ? sql`AND i.student_id = ${studentId}` : sql``;
  const rows = await client.execute<{ student_id: string; id: string }>(sql`
    WITH RECURSIVE ${TRANSFER_LINKS}, billed AS (
      SELECT i.student_id, il.enrollment_id AS id
      FROM invoices i JOIN invoice_lines il ON il.invoice_id = i.id
      WHERE i.period = ${period} AND il.kind = 'tuition' AND il.enrollment_id IS NOT NULL ${own}
      UNION
      SELECT b.student_id, CASE WHEN link.from_id = b.id THEN link.to_id ELSE link.from_id END
      FROM billed b JOIN link ON b.id IN (link.from_id, link.to_id))
    SELECT student_id, id FROM billed`);
  return rows.map((r) => ({ studentId: r.student_id, enrollmentId: r.id }));
}

/** T-531: ko'chirib ochilgan a'zolik zanjiridagi birinchisi; ko'chirilmagan bo'lsa — `null`. */
export async function firstBeforeTransfer(
  tx: Transaction,
  enrollmentId: string,
): Promise<{ id: string; startDate: string } | null> {
  const [row] = await tx.execute<{ id: string; start_date: string }>(sql`
    WITH RECURSIVE ${TRANSFER_LINKS}, prior AS (
      SELECT link.from_id AS id, 1 AS depth FROM link WHERE link.to_id = ${enrollmentId}
      UNION ALL
      SELECT link.from_id, prior.depth + 1 FROM prior JOIN link ON link.to_id = prior.id)
    SELECT e.id, e.start_date::text AS start_date FROM prior JOIN enrollments e ON e.id = prior.id
    ORDER BY prior.depth DESC LIMIT 1`);
  return row ? { id: row.id, startDate: row.start_date } : null;
}

/** T-537: ko'chirish zanjiridagi hamma a'zolik (o'zi ham), birinchisidan. */
export async function transferChain(tx: Transaction, enrollmentId: string): Promise<string[]> {
  const rows = await tx.execute<{ id: string }>(sql`
    WITH RECURSIVE ${TRANSFER_LINKS}, chain AS (
      SELECT ${enrollmentId}::uuid AS id
      UNION
      SELECT CASE WHEN link.from_id = c.id THEN link.to_id ELSE link.from_id END
      FROM chain c JOIN link ON c.id IN (link.from_id, link.to_id))
    SELECT e.id FROM chain JOIN enrollments e ON e.id = chain.id ORDER BY e.start_date, e.created_at`);
  return rows.map((r) => r.id);
}
