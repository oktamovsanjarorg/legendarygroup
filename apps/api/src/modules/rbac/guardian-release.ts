import { guardians, roles, studentGuardians, type Transaction, userRoles, users } from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { unlinkTelegram } from './telegram-unlink.js';
import { bumpPermissionsVersion } from './user-version.js';

/**
 * T-235: ota-ona oxirgi farzandidan uzilsa — panel «farzandingiz bogʻlanmagan» boʻlib qolmasin.
 * «Ota-ona» roli olinadi, yozuv akkauntdan ajratiladi; boshqa roli (masalan, ustoz) boʻlmasa —
 * Telegram ham uziladi, sessiyalar yopiladi. Farzandi qolgan boʻlsa — hech narsa oʻzgarmaydi.
 * Natija — akkauntning Telegram ID'si (uzishdan oldingi) yoki `null`.
 */
export async function releaseOrphanGuardian(
  tx: Transaction,
  guardianId: string,
  now: Date,
): Promise<bigint | null> {
  const [g] = await tx
    .select({ userId: guardians.userId })
    .from(guardians)
    .where(eq(guardians.id, guardianId));
  if (!g?.userId) return null;
  const userId = g.userId;
  const [u] = await tx.select({ tg: users.telegramId }).from(users).where(eq(users.id, userId));
  const [left] = await tx
    .select({ id: studentGuardians.studentId })
    .from(studentGuardians)
    .where(eq(studentGuardians.guardianId, guardianId))
    .limit(1);
  if (left) return u?.tg ?? null;
  const [role] = await tx.select().from(roles).where(eq(roles.code, 'guardian'));
  if (role)
    await tx
      .delete(userRoles)
      .where(and(eq(userRoles.userId, userId), eq(userRoles.roleId, role.id)));
  await tx.update(guardians).set({ userId: null }).where(eq(guardians.id, guardianId));
  const [other] = await tx
    .select({ id: userRoles.roleId })
    .from(userRoles)
    .where(eq(userRoles.userId, userId))
    .limit(1);
  if (other) await bumpPermissionsVersion(tx, userId);
  else await unlinkTelegram(tx, userId, now);
  return u?.tg ?? null;
}
