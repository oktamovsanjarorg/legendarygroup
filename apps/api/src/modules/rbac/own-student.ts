import { students, type Transaction, users } from '@lg/db';
import { and, eq, inArray } from 'drizzle-orm';

/**
 * T-632 (BR-52): kelgan Telegram shu oʻquvchi(lar)dan birining oʻziniki — oʻquvchi oʻziga oʻzi
 * ota-ona boʻla olmaydi. Ota-onani Telegram'ga bogʻlaydigan har yoʻl (havola, raqam, oila raqami)
 * bogʻlashdan oldin shuni soʻraydi. Oʻsha oʻquvchi yoki `null`.
 */
export async function ownStudentOf(
  tx: Transaction,
  telegramId: bigint,
  studentIds: readonly string[],
): Promise<{ id: string; fullName: string } | null> {
  if (studentIds.length === 0) return null;
  const [own] = await tx
    .select({ id: students.id, fullName: students.fullName })
    .from(students)
    .innerJoin(users, eq(users.id, students.userId))
    .where(and(eq(users.telegramId, telegramId), inArray(students.id, [...studentIds])))
    .limit(1);
  return own ?? null;
}
