import { guardians, studentGuardians, type Transaction, users } from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { hasStaffRole } from '../rbac/index.js';

/**
 * T-223 (Q-130): qoʻlda yozilgan raqam Telegram tasdiqlamagan — birovning raqamini yozib, uning
 * akkauntiga kirib boʻlmasin. Qabul qilinadi faqat:
 * - raqam bazada yoʻq (yangi ota-ona), yoki
 * - raqam shu farzandning ota-onasiniki va uning akkaunti hali Telegram'ga ulanmagan
 *   (yoki aynan shu Telegram'ga ulangan).
 * Xodim raqami — hech qachon.
 */
export async function typedPhoneAllowed(
  tx: Transaction,
  input: { phone: string; studentId: string; telegramId: bigint },
): Promise<boolean> {
  const [user] = await tx.select().from(users).where(eq(users.phone, input.phone));
  if (user) {
    if (await hasStaffRole(tx, user.id)) return false;
    if (user.telegramId !== null && user.telegramId !== input.telegramId) return false;
  }
  const [guardian] = await tx.select().from(guardians).where(eq(guardians.phone, input.phone));
  if (!guardian) return user === undefined;
  const [link] = await tx
    .select({ id: studentGuardians.guardianId })
    .from(studentGuardians)
    .where(
      and(
        eq(studentGuardians.studentId, input.studentId),
        eq(studentGuardians.guardianId, guardian.id),
      ),
    );
  return link !== undefined;
}
