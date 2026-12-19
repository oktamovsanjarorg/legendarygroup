import { DEFAULT_BRANCH_ID } from '@lg/contracts';
import {
  type Database,
  enrollments,
  groups,
  guardians,
  roles,
  studentGuardians,
  students,
  userRoles,
  users,
} from '@lg/db';
import { normalizeUz } from '@lg/i18n';
import { eq } from 'drizzle-orm';

/** Ko'rish rejimi (ADR 0014): Telegramga ulangan o'quvchi va ota-onasi (haqiqiy ilovasi bor). */
export interface E2eView {
  studentId: string;
  studentName: string;
  studentUserId: string;
  guardianName: string;
}

async function userWithRole(db: Database, role: 'student' | 'guardian', name: string, n: number) {
  const [r] = await db.select().from(roles).where(eq(roles.code, role));
  const [u] = await db
    .insert(users)
    .values({
      fullName: name,
      phone: `+9989377000${n}`,
      telegramId: BigInt(710_000_000 + n),
    })
    .returning({ id: users.id });
  if (!r || !u) throw new Error(`e2e ${role} foydalanuvchisi yaratilmadi`);
  await db.insert(userRoles).values({ userId: u.id, roleId: r.id });
  return u.id;
}

/** O'quvchi + ota-ona (ikkalasi Telegramga ulangan), guruhga yozilgan. */
export async function createViewFixtures(
  db: Database,
  input: { groupName: string; startDate: string },
): Promise<E2eView> {
  const studentName = 'Koʻriladigan Oʻquvchi';
  const guardianName = 'Koʻriladigan Ota-ona';
  const studentUserId = await userWithRole(db, 'student', studentName, 1);
  const guardianUserId = await userWithRole(db, 'guardian', guardianName, 2);
  const [s] = await db
    .insert(students)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      fullName: studentName,
      searchName: normalizeUz(studentName),
      userId: studentUserId,
    })
    .returning();
  const [g] = await db
    .insert(guardians)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      fullName: guardianName,
      phone: '+998937700002',
      userId: guardianUserId,
    })
    .returning();
  const [grp] = await db.select().from(groups).where(eq(groups.name, input.groupName));
  if (!s || !g || !grp) throw new Error("e2e ko'rish fixture'i yaratilmadi");
  await db
    .insert(studentGuardians)
    .values({ studentId: s.id, guardianId: g.id, relation: 'mother', isPrimary: true });
  await db
    .insert(enrollments)
    .values({ groupId: grp.id, studentId: s.id, startDate: input.startDate });
  return { studentId: s.id, studentName, studentUserId, guardianName };
}
