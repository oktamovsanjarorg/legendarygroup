import {
  GUARDIAN_NOTICE_TYPES,
  type NoticeAudience,
  type NoticeType,
  type RoleCode,
  STUDENT_NOTICE_TYPES,
} from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  courses,
  createDb,
  type Database,
  groups,
  notifications,
  seed,
  students,
  teacherComments,
  users,
} from '@lg/db';
import { formatDateToYmd } from '@lg/domain';
import { and, desc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { linkParentOnBot } from '../../test/parent-link.js';
import { createUserWithRole, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { ParentDigestService } from '../reports/parent-digest.service.js';
import { isoWeekday } from '../reports/weekly-day.js';
import { NotificationsService } from './notifications.service.js';

/** T-568 (BR-54): «Kimga qanday xabar boradi» — markaz boʻyicha bitta sozlama. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let studentId = '';
const userOf: Record<NoticeAudience, string> = { student: '', guardian: '' };
let seq = 0;

const patch = (notices: object, role: RoleCode = 'director') =>
  t.app.inject({
    method: 'PATCH',
    url: '/api/settings',
    payload: { notices },
    headers: { authorization: `Bearer ${tokens.get(role)}` },
  });
const allOn = <T extends string>(types: readonly T[]) =>
  Object.fromEntries(types.map((x) => [x, true]));
const send = (audience: NoticeAudience, type: NoticeType) =>
  t.app.get(NotificationsService).notify({
    userId: userOf[audience],
    type,
    audience,
    payload: { studentId, studentName: 'Ali', title: 'T', body: 'B' },
    dedupeKey: `t568-${(seq += 1)}`,
  });
const rowsOf = async (audience: NoticeAudience, type: NoticeType) =>
  (
    await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(and(eq(notifications.userId, userOf[audience]), eq(notifications.type, type)))
  ).length;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  userOf.student = await createUserWithRole(db, 'student', '+998905680001');
  const [s] = await db
    .insert(students)
    .values({ fullName: 'Ali Valiyev', searchName: 'ali valiyev', userId: userOf.student })
    .returning();
  studentId = s!.id;
  userOf.guardian = (await linkParentOnBot(db, studentId)).userId;
  await db.update(users).set({ telegramId: 5_680_001n }).where(eq(users.id, userOf.student));
  await db.update(users).set({ telegramId: 5_680_002n }).where(eq(users.id, userOf.guardian));
});
beforeEach(async () => {
  const res = await patch({
    student: allOn(STUDENT_NOTICE_TYPES),
    guardian: allOn(GUARDIAN_NOTICE_TYPES),
    weeklyReportDay: 7,
  });
  expect(res.statusCode).toBe(200);
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

const CASES: [NoticeAudience, NoticeType][] = [
  ...STUDENT_NOTICE_TYPES.map((x): [NoticeAudience, NoticeType] => ['student', x]),
  ...GUARDIAN_NOTICE_TYPES.map((x): [NoticeAudience, NoticeType] => ['guardian', x]),
];

describe('BR-54: har tur × har kimga', () => {
  it.each(CASES)('%s, %s: yoqilgan — boradi, oʻchirilgan — bormaydi', async (audience, type) => {
    const before = await rowsOf(audience, type);
    expect(await send(audience, type)).not.toBeNull();
    expect(await rowsOf(audience, type)).toBe(before + 1);
    expect((await patch({ [audience]: { [type]: false } })).statusCode).toBe(200);
    expect(await send(audience, type)).toBeNull();
    expect(await rowsOf(audience, type)).toBe(before + 1);
  });

  it('ikki ustun mustaqil: ota-onaga oʻchirilgan — oʻquvchiga boraveradi va aksincha', async () => {
    await patch({ guardian: { attendance_absent: false } });
    expect(await send('guardian', 'attendance_absent')).toBeNull();
    expect(await send('student', 'attendance_absent')).not.toBeNull();
    await patch({ guardian: { attendance_absent: true }, student: { attendance_absent: false } });
    expect(await send('guardian', 'attendance_absent')).not.toBeNull();
    expect(await send('student', 'attendance_absent')).toBeNull();
  });

  it('«tuzatildi» xabarlari asosiysi bilan birga; xodimga — doim', async () => {
    const notify = (type: 'attendance_correction' | 'test_result_changed') =>
      t.app.get(NotificationsService).notify({
        userId: userOf.guardian,
        type,
        audience: 'guardian',
        payload: { studentName: 'Ali' },
        dedupeKey: `t568-${(seq += 1)}`,
      });
    expect(await notify('attendance_correction')).not.toBeNull();
    expect(await notify('test_result_changed')).not.toBeNull();
    await patch({
      guardian: { attendance_absent: false, test_results_published: false, announcement: false },
    });
    expect(await notify('attendance_correction')).toBeNull();
    expect(await notify('test_result_changed')).toBeNull();
    expect(
      await t.app.get(NotificationsService).notify({
        userId: userOf.guardian,
        type: 'announcement',
        audience: 'staff',
        payload: { title: 'T', body: 'B' },
      }),
    ).not.toBeNull();
  });
});

describe('BR-54: sozlash, haftalik kun va eʼlon', () => {
  it('faqat Direktor oʻzgartiradi (403); nomaʼlum tur — 400', async () => {
    for (const role of ['admin', 'teacher', 'guardian', 'student'] as const)
      expect((await patch({ guardian: { announcement: false } }, role)).statusCode).toBe(403);
    expect((await patch({ student: { billing_reminder: false } })).statusCode).toBe(400);
  });

  it('bitta tugma boshqalarini oʻzgartirmaydi; «Kim nima qildi»da aynan shu qator', async () => {
    await patch({ guardian: { attendance_late: false } });
    const res = await patch({ guardian: { announcement: false } });
    const { notices } = res.json<{ notices: { guardian: object; student: object } }>();
    expect(notices.guardian).toMatchObject({ attendance_late: false, announcement: false });
    expect(notices.student).toEqual(allOn(STUDENT_NOTICE_TYPES));
    const [log] = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.entity, 'settings'))
      .orderBy(desc(auditLogs.at))
      .limit(1);
    expect(log?.before).toEqual({ 'notice.guardian.announcement': true });
    expect(log?.after).toEqual({ 'notice.guardian.announcement': false });
  });

  it('haftalik hisobot faqat belgilangan kuni, hammaga; oʻchirilsa — umuman yoʻq', async () => {
    const digest = t.app.get(ParentDigestService);
    const today = isoWeekday(formatDateToYmd(new Date()));
    // Maʼlumotsiz hafta yuborilmaydi — ustoz izohi yoziladi.
    const [course] = await db
      .insert(courses)
      .values({ name: 'Kimyo', defaultMonthlyPrice: 1n, lessonDurationMin: 60 })
      .returning();
    const [group] = await db
      .insert(groups)
      .values({
        courseId: course!.id,
        name: 'K1',
        monthlyPrice: 1n,
        maxStudents: 5,
        startDate: '2026-09-01',
        gradingConfig: { scale: '0_5', kinds: ['homework'] },
      })
      .returning();
    await db.insert(teacherComments).values({
      studentId,
      groupId: group!.id,
      text: 'Faol',
      createdBy: userOf.guardian,
    });
    await patch({ weeklyReportDay: (today % 7) + 1 });
    expect(await digest.dispatchWeeklyDue()).toBe(0);
    await patch({ weeklyReportDay: today, guardian: { weekly_parent_report: false } });
    expect(await digest.dispatchWeeklyDue()).toBe(0);
    await patch({ guardian: { weekly_parent_report: true } });
    expect(await digest.dispatchWeeklyDue()).toBeGreaterThanOrEqual(1);
  });

  it('eʼlon: oʻchirilgan tomon qabul qiluvchilar soniga kirmaydi', async () => {
    const count = async () =>
      (
        await t.app.inject({
          method: 'GET',
          url: '/api/announcements/preview?targetType=all&recipients=everyone',
          headers: { authorization: `Bearer ${tokens.get('admin')}` },
        })
      ).json<{ recipientCount: number }>().recipientCount;
    expect(await count()).toBe(2);
    await patch({ guardian: { announcement: false } });
    expect(await count()).toBe(1);
    await patch({ student: { announcement: false } });
    expect(await count()).toBe(0);
  });
});
