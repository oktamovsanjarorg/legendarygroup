import type { RoleCode } from '@lg/contracts';
import {
  attendance,
  closeDb,
  createDb,
  type Database,
  guardians,
  lessons,
  notifications,
  outboxEvents,
  seed,
  users,
  teacherComments,
} from '@lg/db';
import { eq, and, like } from 'drizzle-orm';
import { addDays, type Clock, formatDateToYmd } from '@lg/domain';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { QUEUES, QueueService } from '../../common/queue/queue.service.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { AttendanceNoticeProcessor } from './attendance-notice.processor.js';
import { AttendanceNoticeService } from './attendance-notice.service.js';

/** Sanalar real soatdan (Toshkent): qattiq sana ertasi kuni testni yiqitadi. */
const TODAY = formatDateToYmd(new Date());
const START = addDays(TODAY, -14);

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let teacherToken: string;
let teacherUserId: string;
let adminToken: string;
let parentUserId: string;

let groupId: string;
let lessonId: string;
let studentId: string;

let noticeService: AttendanceNoticeService;
let noticeProcessor: AttendanceNoticeProcessor;
let clock: Clock;

const at = (iso: string) => {
  const now = new Date(iso);
  vi.spyOn(clock, 'now').mockImplementation(() => new Date(now));
  vi.spyOn(clock, 'nowMs').mockImplementation(() => now.getTime());
  vi.spyOn(clock, 'today').mockImplementation(() => formatDateToYmd(now));
};

const call = (method: 'GET' | 'POST', url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);

  adminToken = tokens.get('admin')!;
  teacherUserId = await createUserWithRole(db, 'teacher');
  teacherToken = await tokenFor(t, db, teacherUserId, 'teacher');

  // Tuzatish tunda kutadi (BR-31) — test har soatda bir xil: bugun, kunduzi.
  clock = t.app.get<Clock>(CLOCK_TOKEN);
  at(`${TODAY}T12:00:00+05:00`);
  noticeService = t.app.get(AttendanceNoticeService);
  noticeProcessor = t.app.get(AttendanceNoticeProcessor);

  // Kurs, xona, guruh
  const courseRes = await call('POST', 'courses', adminToken, {
    name: 'Matematika SAT',
    defaultMonthlyPrice: '800000',
    lessonDurationMin: 90,
  });
  const courseId = courseRes.json<{ id: string }>().id;

  const roomRes = await call('POST', 'rooms', adminToken, { name: 'Room 303', capacity: 25 });
  const roomId = roomRes.json<{ id: string }>().id;

  const groupRes = await call('POST', 'groups', adminToken, {
    courseId,
    roomId,
    name: 'SAT-M1',
    maxStudents: 20,
    startDate: START,
    monthlyPrice: '800000',
    teachers: [{ teacherId: teacherUserId, role: 'main' }],
  });
  groupId = groupRes.json<{ id: string }>().id;

  // Ota-ona foydalanuvchisi va o'quvchi
  parentUserId = await createUserWithRole(db, 'guardian', '+998909998877');
  // BR-31 xabari Telegram orqali ketadi; Telegram'siz ota-ona — darhol `failed` (T-109, #33).
  await db.update(users).set({ telegramId: 7_000_113n }).where(eq(users.id, parentUserId));

  const studentRes = await call('POST', 'students', adminToken, {
    fullName: 'Anvar Qodirov',
    guardians: [{ fullName: 'Vali Qodirov', phone: '+998909998877', relation: 'father' }],
  });
  const sData = studentRes.json<{ id: string; guardians: { guardianId: string }[] }>();
  studentId = sData.id;

  // Guardian'ga userId bog'laymiz
  await db
    .update(guardians)
    .set({ userId: parentUserId })
    .where(eq(guardians.id, sData.guardians[0]!.guardianId));

  // Guruhga yozish
  await call('POST', 'enrollments', adminToken, {
    studentId,
    groupId,
    startDate: START,
  });

  // Bugungi dars yaratamiz
  const [l] = await db
    .insert(lessons)
    .values({
      groupId,
      date: TODAY,
      startTime: '10:00',
      endTime: '11:30',
      roomId,
      teacherId: teacherUserId,
      status: 'scheduled',
    })
    .returning();
  lessonId = l!.id;
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-113: "Kelmadi/kech qoldi" xabari ota-onaga (FR-ATT-3, BR-31, BR-10)', () => {
  it('1. Davomat saqlanganda Outbox ga AttendanceMarked hodisasi yoziladi', async () => {
    const res = await call('POST', `attendance/lessons/${lessonId}`, teacherToken, {
      items: [{ studentId, status: 'absent' }],
    });
    expect(res.statusCode).toBe(201);

    const events = await db
      .select()
      .from(outboxEvents)
      .where(eq(outboxEvents.type, 'AttendanceMarked'));

    expect(events.length).toBeGreaterThanOrEqual(1);
    const lastEvent = events[events.length - 1]!;
    expect(lastEvent.payload).toMatchObject({
      lessonId,
      studentId,
      status: 'absent',
    });
  });

  it('2. BR-31 3 daqiqalik oyna oʻtgach, processor ota-onaga "kelmadi" xabarini yuboradi', async () => {
    // Ustoz izohi davomat bilan birga saqlanadi: ota-onaga ko'rinadigani xabarga qo'shiladi.
    await db.insert(teacherComments).values([
      {
        studentId,
        groupId,
        lessonId,
        text: 'Ichki eslatma',
        visibility: 'internal',
        createdBy: teacherUserId,
      },
      {
        studentId,
        groupId,
        lessonId,
        text: 'Kasal, ertaga keladi',
        visibility: 'guardian',
        createdBy: teacherUserId,
      },
    ]);
    // 3 daqiqalik oyna o'tdi deb faraz qilib, processor ishga tushiriladi
    await noticeProcessor.process({ lessonId, studentId });

    const notifs = await db
      .select()
      .from(notifications)
      .where(
        and(eq(notifications.userId, parentUserId), eq(notifications.type, 'attendance_absent')),
      );

    expect(notifs.length).toBe(1);
    expect(notifs[0]?.title).toContain('Darsga kelmadi');
    expect(notifs[0]?.body).toContain('Anvar Qodirov');
    expect(notifs[0]?.body).toContain('Ustoz izohi: Kasal, ertaga keladi');
    expect(notifs[0]?.body).not.toContain('Ichki eslatma');
    expect(notifs[0]?.status).toBe('queued');
  });

  it('3. Qayta saqlanganda dedup ishlaydi (bitta xabar, ikkinchi marta takrorlanmaydi)', async () => {
    // Yana processor ishga tushsa ham, duplicate bo'lmaydi
    await noticeProcessor.process({ lessonId, studentId });

    const notifs = await db
      .select()
      .from(notifications)
      .where(
        and(eq(notifications.userId, parentUserId), eq(notifications.type, 'attendance_absent')),
      );

    expect(notifs.length).toBe(1);
  });

  it('4. BR-31: Xabar ketganidan keyin ustoz davomatni "keldi"ga tuzatsa, tuzatish xabari ketadi', async () => {
    // Ustoz keldi deb tuzatadi
    const res = await call('POST', `attendance/lessons/${lessonId}`, teacherToken, {
      items: [{ studentId, status: 'present' }],
    });
    expect(res.statusCode).toBe(201);

    // Event orqali noticeService tuzatishni qayta ishlaydi
    await noticeService.handleAttendanceMarked({
      lessonId,
      studentId,
      status: 'present',
      lateMinutes: null,
      previousStatus: 'absent',
      markedAt: new Date().toISOString(),
    });

    const correctionNotifs = await db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, parentUserId),
          eq(notifications.type, 'attendance_correction'),
        ),
      );

    expect(correctionNotifs.length).toBe(1);
    expect(correctionNotifs[0]?.title).toContain('Farzandingiz darsda');
    expect(correctionNotifs[0]?.body).toContain('Uzr, xatolik yuz bergan');
  });

  it('5. BR-31: 3 daqiqalik oyna ichida ustoz "keldi"ga tuzatsa — xabar bekor qilinadi', async () => {
    // Yangi dars yaratamiz
    const [l2] = await db
      .insert(lessons)
      .values({
        groupId,
        date: TODAY,
        startTime: '12:00',
        endTime: '13:30',
        status: 'scheduled',
      })
      .returning();
    const lesson2Id = l2!.id;

    // Ustoz avval kelmadi deb belgiladi
    await call('POST', `attendance/lessons/${lesson2Id}`, teacherToken, {
      items: [{ studentId, status: 'absent' }],
    });

    // Ammo 3 daqiqa o'tmasdan ustoz "keldi"ga tuzatdi
    await call('POST', `attendance/lessons/${lesson2Id}`, teacherToken, {
      items: [{ studentId, status: 'present' }],
    });

    // 3 daqiqalik oyna tugab, processor ishga tushganda:
    await noticeProcessor.process({ lessonId: lesson2Id, studentId });

    // lesson2Id bo'yicha hech qanday xabarnoma ketmasligi kerak!
    const notifs = await db
      .select()
      .from(notifications)
      .where(like(notifications.dedupeKey, `att:${lesson2Id}:%`));

    expect(notifs.length).toBe(0);
  });

  it('6. BR-10: Kechikish < 15 daqiqa boʻlsa xabar yuborilmaydi; >= 15 boʻlsa yuboriladi', async () => {
    const [l3] = await db
      .insert(lessons)
      .values({
        groupId,
        date: TODAY,
        startTime: '14:00',
        endTime: '15:30',
        status: 'scheduled',
      })
      .returning();
    const lesson3Id = l3!.id;

    // 10 daqiqa kechikish (< 15)
    await call('POST', `attendance/lessons/${lesson3Id}`, teacherToken, {
      items: [{ studentId, status: 'late', lateMinutes: 10 }],
    });
    await noticeProcessor.process({ lessonId: lesson3Id, studentId });

    let notifs = await db
      .select()
      .from(notifications)
      .where(like(notifications.dedupeKey, `att:${lesson3Id}:%`));
    expect(notifs.length).toBe(0);

    // 25 daqiqa kechikish (>= 15)
    await call('POST', `attendance/lessons/${lesson3Id}`, teacherToken, {
      items: [{ studentId, status: 'late', lateMinutes: 25 }],
    });
    await noticeProcessor.process({ lessonId: lesson3Id, studentId });

    notifs = await db
      .select()
      .from(notifications)
      .where(like(notifications.dedupeKey, `att:${lesson3Id}:%`));
    expect(notifs.length).toBe(1);
    expect(notifs[0]?.type).toBe('attendance_late');
    expect(notifs[0]?.body).toContain('25 daqiqa kechikib keldi');
  });

  it('7. "Kelmadi" xabari ketgach "kechikdi"ga oʻzgarsa — ota-onaga necha daqiqa kechikkani bilan tuzatish', async () => {
    const [l4] = await db
      .insert(lessons)
      .values({ groupId, date: TODAY, startTime: '16:00', endTime: '17:30', status: 'scheduled' })
      .returning();
    const lesson4Id = l4!.id;
    await call('POST', `attendance/lessons/${lesson4Id}`, teacherToken, {
      items: [{ studentId, status: 'absent' }],
    });
    await noticeProcessor.process({ lessonId: lesson4Id, studentId });

    const res = await call('POST', `attendance/lessons/${lesson4Id}`, teacherToken, {
      items: [{ studentId, status: 'late', lateMinutes: 20 }],
    });
    expect(res.statusCode).toBe(201);
    const late = {
      lessonId: lesson4Id,
      studentId,
      status: 'late',
      lateMinutes: 20,
      previousStatus: 'absent',
      markedAt: new Date().toISOString(),
    };
    await noticeService.handleAttendanceMarked(late);
    // Takroriy event (outbox qayta urinish) ikkinchi xabar bermaydi
    await noticeService.handleAttendanceMarked(late);

    const corr = await db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, parentUserId),
          like(notifications.dedupeKey, `att:corr:${lesson4Id}:%`),
        ),
      );
    expect(corr.map((n) => n.type)).toEqual(['attendance_correction']);
    expect(corr[0]?.title).toContain('kechikib keldi');
    expect(corr[0]?.body).toContain('20 daqiqa kechikib keldi');
  });

  it('8. Oyna ichida "kelmadi" → "kechikdi": tuzatish emas, oyna oxirida oddiy "kechikdi" xabari', async () => {
    const [l5] = await db
      .insert(lessons)
      .values({ groupId, date: TODAY, startTime: '18:00', endTime: '19:30', status: 'scheduled' })
      .returning();
    const lesson5Id = l5!.id;
    await call('POST', `attendance/lessons/${lesson5Id}`, teacherToken, {
      items: [{ studentId, status: 'absent' }],
    });
    await call('POST', `attendance/lessons/${lesson5Id}`, teacherToken, {
      items: [{ studentId, status: 'late', lateMinutes: 30 }],
    });
    await noticeService.handleAttendanceMarked({
      lessonId: lesson5Id,
      studentId,
      status: 'late',
      lateMinutes: 30,
      previousStatus: 'absent',
      markedAt: new Date().toISOString(),
    });
    await noticeProcessor.process({ lessonId: lesson5Id, studentId });

    const notifs = await db
      .select()
      .from(notifications)
      .where(like(notifications.dedupeKey, `att:%${lesson5Id}:%`));
    expect(notifs.map((n) => n.type)).toEqual(['attendance_late']);
    expect(notifs[0]?.body).toContain('30 daqiqa kechikib keldi');
  });
});

describe('BR-30, BR-31: dars kunidan keyin tuzatilgan davomat xabari', () => {
  const LESSON_DAY = addDays(TODAY, -1);
  const lessonAt = async (startTime: string, date = LESSON_DAY) => {
    const [l] = await db
      .insert(lessons)
      .values({
        groupId,
        date,
        startTime,
        endTime: `${startTime.slice(0, 2)}:50`,
        status: 'scheduled',
      })
      .returning();
    return l!.id;
  };
  /** Soat suriladi — token eskiradi, shuning uchun davomat to'g'ridan-to'g'ri yoziladi. */
  const mark = async (id: string, status: 'absent' | 'present') => {
    const row = { status, markedBy: teacherUserId, markedAt: clock.now() };
    await db
      .insert(attendance)
      .values({ lessonId: id, studentId, ...row })
      .onConflictDoUpdate({ target: [attendance.lessonId, attendance.studentId], set: row });
  };
  const event = (id: string, status: string, previousStatus: string | null) =>
    noticeService.handleAttendanceMarked({
      lessonId: id,
      studentId,
      status,
      lateMinutes: null,
      previousStatus,
      markedAt: clock.now().toISOString(),
    });
  const sent = (id: string) =>
    db
      .select({ type: notifications.type, body: notifications.body })
      .from(notifications)
      .where(like(notifications.dedupeKey, `att:%${id}:%`))
      .orderBy(notifications.createdAt);
  const job = (kind: string, id: string) =>
    t.app.get(QueueService).queue(QUEUES.attendanceNotice).getJob(`${kind}:${id}:${studentId}`);

  it('tunda yozilgan «kelmadi» — ertalab 08:00 da, «bugun» emas, dars sanasi bilan', async () => {
    const id = await lessonAt('09:00');
    at(`${TODAY}T22:00:00+05:00`);
    await mark(id, 'absent');
    await event(id, 'absent', null);
    expect((await job('att-notice', id))?.delay).toBe(10 * 3_600_000);
    await noticeProcessor.process({ lessonId: id, studentId });
    const [n] = await sent(id);
    expect(n?.body).toContain(`${LESSON_DAY.split('-').reverse().join('.')} kuni`);
  });

  it('tuzatish tunda ketmaydi, ertalab — oxirgi holat boʻyicha, bir marta', async () => {
    const id = await lessonAt('10:00');
    at(`${TODAY}T12:00:00+05:00`);
    await mark(id, 'absent');
    await noticeProcessor.process({ lessonId: id, studentId });

    at(`${TODAY}T23:00:00+05:00`);
    await mark(id, 'present');
    await event(id, 'present', 'absent');
    expect((await sent(id)).map((n) => n.type)).toEqual(['attendance_absent']);
    const delayed = await job('att-corr', id);
    expect(delayed?.delay).toBe(9 * 3_600_000);

    await noticeProcessor.process(delayed!.data as { lessonId: string; studentId: string });
    // Kunduzi yana ikki marta oʻzgartirildi — ota-onaga ikkinchi tuzatish ketmaydi.
    at(`${TODAY}T14:00:00+05:00`);
    await mark(id, 'absent');
    await event(id, 'absent', 'present');
    await noticeProcessor.process({ lessonId: id, studentId });
    await mark(id, 'present');
    await event(id, 'present', 'absent');
    expect((await sent(id)).map((n) => n.type)).toEqual([
      'attendance_absent',
      'attendance_correction',
    ]);
  });

  it('oʻtgan dars qayta saqlandi, belgi oʻzgarmadi — xabar rejalashtirilmaydi', async () => {
    const id = await lessonAt('11:00');
    at(`${TODAY}T12:00:00+05:00`);
    await event(id, 'absent', 'absent');
    expect(await job('att-notice', id)).toBeUndefined();
  });
});
