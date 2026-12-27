import { DEFAULT_BRANCH_ID } from '@lg/contracts';
import {
  type Database,
  enrollments,
  groups,
  groupTeachers,
  guardians,
  lessons,
  roles,
  studentGuardians,
  students,
  userRoles,
  users,
} from '@lg/db';
import { normalizeUz } from '@lg/i18n';
import { addDays } from '@lg/domain';
import { eq } from 'drizzle-orm';

/** Ko'rish rejimi (ADR 0014): Telegramga ulangan o'quvchi va ota-onasi (haqiqiy ilovasi bor). */
export interface E2eView {
  studentId: string;
  studentName: string;
  studentUserId: string;
  guardianName: string;
  studentTelegramId: string;
  guardianTelegramId: string;
  /** FR-ATT-7: ertangi va indingi darsi bor guruh («Darsga kelolmayman»). */
  absence: { groupName: string; lessonIds: string[]; teacherTelegramId: string };
}

interface ViewTeacher {
  id: string;
  telegramId: string;
}

async function userWithRole(db: Database, role: 'student' | 'guardian', name: string, n: number) {
  const [r] = await db.select().from(roles).where(eq(roles.code, role));
  const [u] = await db
    .insert(users)
    .values({
      fullName: name,
      phone: `+9989377000${n}`,
      telegramId: BigInt(TELEGRAM_BASE + n),
    })
    .returning({ id: users.id });
  if (!r || !u) throw new Error(`e2e ${role} foydalanuvchisi yaratilmadi`);
  await db.insert(userRoles).values({ userId: u.id, roleId: r.id });
  return u.id;
}

const TELEGRAM_BASE = 710_000_000;
const ABSENCE_GROUP = 'E2E-Kelolmayman';

/** Alohida guruh: ertaga va indin dars — hisob-kitob guruhiga (E2E-1) dars qoʻshilmaydi. */
async function absenceLessons(
  db: Database,
  o: { courseId: string; teacherId: string; studentId: string; today: string },
): Promise<string[]> {
  const [g] = await db
    .insert(groups)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      courseId: o.courseId,
      name: ABSENCE_GROUP,
      monthlyPrice: 600000n,
      maxStudents: 20,
      startDate: o.today,
      gradingConfig: { scale: '0_100', kinds: ['homework'] },
    })
    .returning();
  if (!g) throw new Error('e2e «kelolmayman» guruhi yaratilmadi');
  await db
    .insert(groupTeachers)
    .values({ groupId: g.id, teacherId: o.teacherId, role: 'main', fromDate: o.today });
  await db
    .insert(enrollments)
    .values({ groupId: g.id, studentId: o.studentId, startDate: o.today });
  const rows = await db
    .insert(lessons)
    .values(
      [1, 2].map((n) => ({
        groupId: g.id,
        date: addDays(o.today, n),
        startTime: '07:00',
        endTime: '08:00',
        teacherId: o.teacherId,
      })),
    )
    .returning({ id: lessons.id });
  return rows.map((r) => r.id);
}

/** O'quvchi + ota-ona (ikkalasi Telegramga ulangan), guruhga yozilgan. */
export async function createViewFixtures(
  db: Database,
  input: { groupName: string; startDate: string; today: string; teacher: ViewTeacher },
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
  const lessonIds = await absenceLessons(db, {
    courseId: grp.courseId,
    teacherId: input.teacher.id,
    studentId: s.id,
    today: input.today,
  });
  return {
    studentId: s.id,
    studentName,
    studentUserId,
    guardianName,
    studentTelegramId: String(TELEGRAM_BASE + 1),
    guardianTelegramId: String(TELEGRAM_BASE + 2),
    absence: { groupName: ABSENCE_GROUP, lessonIds, teacherTelegramId: input.teacher.telegramId },
  };
}
