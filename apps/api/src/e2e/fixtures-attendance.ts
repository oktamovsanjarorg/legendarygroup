import { DEFAULT_BRANCH_ID } from '@lg/contracts';
import {
  type Database,
  enrollments,
  groups,
  groupTeachers,
  guardians,
  roles,
  studentGuardians,
  lessons,
  students,
  userRoles,
  users,
} from '@lg/db';
import { normalizeUz } from '@lg/i18n';
import type { Clock } from '@lg/domain';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { eq } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../common/clock/clock.tokens.js';
import { paperFile } from '../test/test-paper.js';

/** Mini App davomati (MT-02): ustoz Telegram orqali, bugungi dars va uning o'quvchilari. */
export interface E2eAttendance {
  teacherTelegramId: string;
  teacherFirstName: string;
  lessonId: string;
  /** T-319: ustoz shu guruhning asosiy ustozi (savol-javob e2e — guruh sahifasidan). */
  groupName: string;
  students: string[];
  /** F-07: birinchi o'quvchi Telegram'ga bog'langan (test yechish e2e). */
  pupilTelegramId: string;
  pupilFirstName: string;
  /** T-535: shu ustoz yordamchi boʻlgan ikkinchi guruh; birinchi oʻquvchi ikkalasida ham bor. */
  secondGroupName: string;
  /** Birinchi oʻquvchining ota-onasi ham Telegram'ga bogʻlangan. */
  parentTelegramId: string;
  parentFirstName: string;
  /** Oldindan yuklangan savollar fayli (`test_paper`) — e2e'da S3 yoʻq. */
  paperFileId: string;
}

const TEACHER_TELEGRAM_ID = 700000001n;
const PUPIL_TELEGRAM_ID = 700000002n;
const PARENT_TELEGRAM_ID = 700000003n;

/** Ustozni Telegram'ga bog'laydi va bugungi darsli alohida guruh yaratadi (BR-30: dars kuni). */
export async function createAttendanceFixtures(
  app: NestFastifyApplication,
  db: Database,
  input: { teacherId: string; courseId: string },
): Promise<E2eAttendance> {
  const today = app.get<Clock>(CLOCK_TOKEN).today();
  await db
    .update(users)
    .set({ telegramId: TEACHER_TELEGRAM_ID })
    .where(eq(users.id, input.teacherId));
  const g = await group(db, input, today, { name: 'E2E-Davomat', role: 'main' });
  // T-535: ustoz yordamchi boʻlgan guruh — testni bu guruhga ham bera oladi.
  const second = await group(db, input, today, { name: 'E2E-Yordamchi', role: 'assistant' });
  const names = ['E2E Davomat Ali', 'E2E Davomat Vali', 'E2E Davomat Gulnora'];
  for (const fullName of names) {
    const [s] = await db
      .insert(students)
      .values({ branchId: DEFAULT_BRANCH_ID, fullName, searchName: normalizeUz(fullName) })
      .returning();
    if (!s) throw new Error("e2e o'quvchisi yaratilmadi");
    await db.insert(enrollments).values({ groupId: g.id, studentId: s.id, startDate: today });
    if (fullName !== names[0]) continue;
    await db.insert(enrollments).values({ groupId: second.id, studentId: s.id, startDate: today });
    await linkPupil(db, s.id, fullName);
  }
  const [lesson] = await db
    .insert(lessons)
    .values({
      groupId: g.id,
      date: today,
      startTime: '09:00',
      endTime: '10:30',
      teacherId: input.teacherId,
    })
    .returning();
  if (!lesson) throw new Error('e2e darsi yaratilmadi');
  return {
    teacherTelegramId: TEACHER_TELEGRAM_ID.toString(),
    teacherFirstName: 'Ustoz',
    lessonId: lesson.id,
    groupName: g.name,
    students: names,
    pupilTelegramId: PUPIL_TELEGRAM_ID.toString(),
    pupilFirstName: 'Oquvchi',
    secondGroupName: second.name,
    parentTelegramId: PARENT_TELEGRAM_ID.toString(),
    parentFirstName: 'Ona',
    paperFileId: await paperFile(db),
  };
}

async function group(
  db: Database,
  input: { teacherId: string; courseId: string },
  today: string,
  { name, role }: { name: string; role: 'main' | 'assistant' },
) {
  const [g] = await db
    .insert(groups)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      courseId: input.courseId,
      name,
      monthlyPrice: 600000n,
      maxStudents: 20,
      startDate: today,
      gradingConfig: { scale: '0_100', kinds: ['homework'] },
    })
    .returning();
  if (!g) throw new Error(`e2e guruhi yaratilmadi: ${name}`);
  await db
    .insert(groupTeachers)
    .values({ groupId: g.id, teacherId: input.teacherId, role, fromDate: today });
  return g;
}

/** O'quvchi hisobi (rol `student`) — Telegram orqali kiradi, shu `students` yozuviga bog'langan. */
async function linkPupil(db: Database, studentId: string, fullName: string): Promise<void> {
  const [u] = await db
    .insert(users)
    .values({ fullName, phone: '+998971110002', telegramId: PUPIL_TELEGRAM_ID })
    .returning();
  const [r] = await db.select().from(roles).where(eq(roles.code, 'student'));
  if (!u || !r) throw new Error('e2e oquvchi hisobi yaratilmadi');
  await db.insert(userRoles).values({ userId: u.id, roleId: r.id });
  await db.update(students).set({ userId: u.id }).where(eq(students.id, studentId));
  // 38-band: ota-onasi botga ulanmagan o'quvchi ilovaga kira olmaydi — bog'langan ota-ona.
  const [gu] = await db
    .insert(users)
    .values({
      fullName: 'E2E Ota-ona',
      phone: '+998971110003',
      telegramId: PARENT_TELEGRAM_ID,
    })
    .returning();
  const [gr] = await db.select().from(roles).where(eq(roles.code, 'guardian'));
  if (!gu || !gr) throw new Error('e2e ota-ona hisobi yaratilmadi');
  await db.insert(userRoles).values({ userId: gu.id, roleId: gr.id });
  const [g] = await db
    .insert(guardians)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      userId: gu.id,
      fullName: 'E2E Ota-ona',
      phone: '+998971110003',
    })
    .returning();
  if (!g) throw new Error('e2e ota-ona yaratilmadi');
  await db
    .insert(studentGuardians)
    .values({ studentId, guardianId: g.id, relation: 'mother', isPrimary: true });
}
