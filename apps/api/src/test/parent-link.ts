import { type Database, guardians, studentGuardians, students } from '@lg/db';
import { eq } from 'drizzle-orm';
import { createUserWithRole } from './role-tokens.js';

let n = 0;

/** BR-52: oʻquvchiga botga ulangan ota-ona — natijalari ochiladi. `userId` — ota-onaning akkaunti. */
export async function linkParentOnBot(
  db: Database,
  studentId: string,
): Promise<{ userId: string; guardianId: string }> {
  const [s] = await db
    .select({ branchId: students.branchId })
    .from(students)
    .where(eq(students.id, studentId));
  if (!s) throw new Error('oʻquvchi yoʻq');
  const phone = `+99895${String((n += 1)).padStart(7, '0')}`;
  const userId = await createUserWithRole(db, 'guardian', phone);
  const [g] = await db
    .insert(guardians)
    .values({ branchId: s.branchId, userId, fullName: `Test ota-ona ${n}`, phone })
    .returning();
  if (!g) throw new Error('ota-ona yaratilmadi');
  await db
    .insert(studentGuardians)
    .values({ studentId, guardianId: g.id, relation: 'mother', isPrimary: false });
  return { userId, guardianId: g.id };
}
