import { roles, type Transaction, userRoles } from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { unlinkTelegram } from './telegram-unlink.js';
import { bumpPermissionsVersion } from './user-version.js';

/**
 * T-237: akkauntdan bitta rol olinadi (oʻquvchi arxivlandi/oʻchirildi, ota-ona farzandsiz qoldi).
 * Boshqa roli qolmasa — Telegram uziladi va sessiyalar yopiladi: rolsiz akkaunt bot va Mini App'da
 * «ulangan» boʻlib qolmasin. Aks holda faqat tokenlar eskiradi (`permissions_version`).
 */
export async function dropRole(
  tx: Transaction,
  userId: string,
  code: 'student' | 'guardian',
  now: Date,
): Promise<void> {
  const [role] = await tx.select().from(roles).where(eq(roles.code, code));
  if (role)
    await tx
      .delete(userRoles)
      .where(and(eq(userRoles.userId, userId), eq(userRoles.roleId, role.id)));
  const [other] = await tx
    .select({ id: userRoles.roleId })
    .from(userRoles)
    .where(eq(userRoles.userId, userId))
    .limit(1);
  if (other) await bumpPermissionsVersion(tx, userId);
  else await unlinkTelegram(tx, userId, now);
}
