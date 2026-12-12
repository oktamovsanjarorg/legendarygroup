import type { RoleCode } from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  guardians,
  lessons,
  notifications,
  seed,
  studentGuardians,
  users,
} from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { and, eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { AttendanceNoticeProcessor } from './attendance-notice.processor.js';

/**
 * T-191: kech qolish chegarasi sozlamadan (BR-10, avval 15 ga qotirilgan edi); «Xabar oladi»
 * (`student_guardians.notify`) o'chirilgan ota-onaga davomat xabari bormaydi (to'lov xabari kabi).
 */
const TODAY = formatDateToYmd(new Date());

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let teacherToken = '';
let groupId = '';
let studentId = '';
let fatherUserId = '';
let motherUserId = '';
let processor: AttendanceNoticeProcessor;

const call = (method: 'POST' | 'PATCH', url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });

async function lessonAt(startTime: string, endTime: string): Promise<string> {
  const [l] = await db
    .insert(lessons)
    .values({ groupId, date: TODAY, startTime, endTime, status: 'scheduled' })
    .returning();
  return l!.id;
}

const sentFor = (lessonId: string) =>
  db
    .select({ userId: notifications.userId, type: notifications.type })
    .from(notifications)
    .where(like(notifications.dedupeKey, `att:${lessonId}:%`));

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const admin = tokens.get('admin')!;
  const teacherId = await createUserWithRole(db, 'teacher');
  teacherToken = await tokenFor(t, db, teacherId, 'teacher');
  processor = t.app.get(AttendanceNoticeProcessor);

  const courseId = (
    await call('POST', 'courses', admin, {
      name: 'T191',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 60,
    })
  ).json<{ id: string }>().id;
  groupId = (
    await call('POST', 'groups', admin, {
      courseId,
      name: 'T191-1',
      maxStudents: 10,
      startDate: addDays(TODAY, -7),
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    })
  ).json<{ id: string }>().id;
  fatherUserId = await createUserWithRole(db, 'guardian', '+998901910001');
  motherUserId = await createUserWithRole(db, 'guardian', '+998901910002');
  await db.update(users).set({ telegramId: 7_019_101n }).where(eq(users.id, fatherUserId));
  await db.update(users).set({ telegramId: 7_019_102n }).where(eq(users.id, motherUserId));
  const student = (
    await call('POST', 'students', admin, {
      fullName: 'Sardor Karimov',
      guardians: [
        { fullName: 'Karim Karimov', phone: '+998901910001', relation: 'father' },
        { fullName: 'Lola Karimova', phone: '+998901910002', relation: 'mother' },
      ],
    })
  ).json<{ id: string; guardians: { guardianId: string; phone: string }[] }>();
  studentId = student.id;
  for (const g of student.guardians) {
    const userId = g.phone === '+998901910001' ? fatherUserId : motherUserId;
    await db.update(guardians).set({ userId }).where(eq(guardians.id, g.guardianId));
  }
  // Ona «Xabar oladi» belgisi o'chirilgan.
  const mother = student.guardians.find((g) => g.phone === '+998901910002')!;
  await db
    .update(studentGuardians)
    .set({ notify: false })
    .where(
      and(
        eq(studentGuardians.studentId, studentId),
        eq(studentGuardians.guardianId, mother.guardianId),
      ),
    );
  await call('POST', 'enrollments', admin, { studentId, groupId, startDate: addDays(TODAY, -7) });
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-191: davomat xabari — sozlama va «Xabar oladi» belgisi', () => {
  it('«Xabar oladi» oʻchirilgan ota-onaga «kelmadi» xabari bormaydi, qolganiga boradi', async () => {
    const lessonId = await lessonAt('09:00', '10:00');
    await call('POST', `attendance/lessons/${lessonId}`, teacherToken, {
      items: [{ studentId, status: 'absent' }],
    });
    await processor.process({ lessonId, studentId });
    const sent = await sentFor(lessonId);
    expect(sent.map((n) => n.userId)).toEqual([fatherUserId]);
  });

  it('BR-10: kech qolish chegarasi sozlamadan — 10 daqiqa boʻlsa 12 daqiqalik kechikish xabar qilinadi', async () => {
    const director = tokens.get('director')!;
    const res = await call('PATCH', 'settings', director, {
      penaltyConfig: { lateThresholdMin: 10 },
    });
    expect(res.statusCode).toBe(200);
    const lessonId = await lessonAt('11:00', '12:00');
    await call('POST', `attendance/lessons/${lessonId}`, teacherToken, {
      items: [{ studentId, status: 'late', lateMinutes: 12 }],
    });
    await processor.process({ lessonId, studentId });
    const sent = await sentFor(lessonId);
    expect(sent).toEqual([{ userId: fatherUserId, type: 'attendance_late' }]);
  });

  it('BR-10: chegaradan kam kechikish xabar qilinmaydi', async () => {
    const lessonId = await lessonAt('13:00', '14:00');
    await call('POST', `attendance/lessons/${lessonId}`, teacherToken, {
      items: [{ studentId, status: 'late', lateMinutes: 9 }],
    });
    await processor.process({ lessonId, studentId });
    expect(await sentFor(lessonId)).toEqual([]);
  });
});
