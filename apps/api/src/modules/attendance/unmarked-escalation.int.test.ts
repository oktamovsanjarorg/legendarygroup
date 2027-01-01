import {
  closeDb,
  courses,
  createDb,
  type Database,
  enrollments,
  groups,
  groupTeachers,
  lessons,
  notifications,
  seed,
  students,
  users,
} from '@lg/db';
import { DEFAULT_BRANCH_ID } from '@lg/contracts';
import { type Clock, tashkentInstant } from '@lg/domain';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { createUserWithRole } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { UnmarkedLessonsService } from './unmarked-lessons.service.js';

let t: TestApp;
let db: Database;
let courseId: string;

const DAY = '2026-12-30';

/** Ustozi `teacherId` boʻlgan, 09:00 da boshlangan belgilanmagan dars. */
const lessonOf = async (teacherId: string, name: string, startTime = '09:00') => {
  const [g] = await db
    .insert(groups)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      courseId,
      name,
      monthlyPrice: 1n,
      maxStudents: 10,
      startDate: '2026-12-01',
      gradingConfig: { scale: '0_5', kinds: ['homework'] },
    })
    .returning();
  // Oʻquvchisiz guruhning darsi «belgilanmagan» sanalmaydi.
  const [s] = await db
    .insert(students)
    .values({ branchId: DEFAULT_BRANCH_ID, fullName: name, searchName: name })
    .returning();
  await db
    .insert(enrollments)
    .values({ groupId: g!.id, studentId: s!.id, startDate: '2026-12-01' });
  const [l] = await db
    .insert(lessons)
    .values({
      groupId: g!.id,
      date: DAY,
      startTime,
      endTime: `${startTime.slice(0, 2)}:50`,
      teacherId,
    })
    .returning();
  return l!.id;
};

const alertedFor = async (lessonId: string) =>
  (
    await db
      .select({ userId: notifications.userId })
      .from(notifications)
      .where(like(notifications.dedupeKey, `att_rem_admin_%_${lessonId}_${DAY}`))
  ).map((r) => r.userId);

const run = async (time = '11:05') => {
  const clock = t.app.get<Clock>(CLOCK_TOKEN);
  const now = vi.spyOn(clock, 'now').mockReturnValue(tashkentInstant(DAY, time));
  const today = vi.spyOn(clock, 'today').mockReturnValue(DAY);
  await t.app.get(UnmarkedLessonsService).sendAttendanceReminders();
  now.mockRestore();
  today.mockRestore();
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  const [c] = await db
    .insert(courses)
    .values({ name: 'Kimyo', defaultMonthlyPrice: 1n, lessonDurationMin: 60 })
    .returning();
  courseId = c!.id;
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('FR-ATT-5: 2 soatlik ogohlantirish va ustoz-rahbar (Sanjar, 30.12)', () => {
  it('boshqa rahbar botda yoʻq — ustozning oʻziga boradi; bor boʻlsa — unga bormaydi', async () => {
    const boss = await createUserWithRole(db, 'director');
    await db.update(users).set({ telegramId: 7001n }).where(eq(users.id, boss));

    const alone = await lessonOf(boss, 'Kimyo 1');
    await run();
    expect(await alertedFor(alone)).toContain(boss);

    const other = await createUserWithRole(db, 'admin');
    await db.update(users).set({ telegramId: 7002n }).where(eq(users.id, other));
    const shared = await lessonOf(boss, 'Kimyo 2', '08:00');
    await run();
    const got = await alertedFor(shared);
    expect(got).toContain(other);
    expect(got).not.toContain(boss);
  });

  it('T-638: birinchi eslatma yordamchi ustozlarga ham, har biriga bir marta', async () => {
    const main = await createUserWithRole(db, 'director');
    const [helper, former, stranger] = await Promise.all([
      createUserWithRole(db, 'teacher'),
      createUserWithRole(db, 'teacher'),
      createUserWithRole(db, 'teacher'),
    ]);
    const lessonId = await lessonOf(main, 'Kimyo 3', '14:00');
    const [l] = await db.select().from(lessons).where(eq(lessons.id, lessonId));
    const role = 'assistant' as const;
    await db.insert(groupTeachers).values([
      { groupId: l!.groupId, teacherId: main, role: 'main', fromDate: '2026-12-01' },
      { groupId: l!.groupId, teacherId: helper, role, fromDate: '2026-12-01' },
      // Tayinlovi tugagan yordamchiga bormaydi
      {
        groupId: l!.groupId,
        teacherId: former,
        role,
        fromDate: '2026-12-01',
        toDate: '2026-12-15',
      },
    ]);
    await run('14:40');
    await run('14:50');
    const got = await db
      .select({ userId: notifications.userId })
      .from(notifications)
      .where(like(notifications.dedupeKey, `att_rem_teacher_${lessonId}_${DAY}%`));
    expect(got.map((r) => r.userId).sort()).toEqual([main, helper].sort());
    expect(got.map((r) => r.userId)).not.toContain(stranger);
  });
});
