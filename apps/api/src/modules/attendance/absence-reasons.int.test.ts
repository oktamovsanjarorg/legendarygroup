import type { LessonAttendance, RoleCode } from '@lg/contracts';
import {
  absenceAsks,
  absenceNotices,
  absenceReasons,
  attendance,
  closeDb,
  createDb,
  type Database,
  guardians,
  lessons,
  notifications,
  seed,
  students,
  users,
} from '@lg/db';
import { addDays, type Clock, formatDateToYmd, tashkentInstant } from '@lg/domain';
import { and, eq, like } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { QUEUES, QueueService } from '../../common/queue/queue.service.js';
import { TEST_ENV } from '../../test/env.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { AbsenceAskService } from './absence-ask.service.js';
import { AttendanceNoticeProcessor } from './attendance-notice.processor.js';
import { AttendanceNoticeService } from './attendance-notice.service.js';

/** BR-31a «Nega kelmadi?» va FR-ATT-7 «Darsga kelolmayman». */
const TODAY = formatDateToYmd(new Date());
const TG = { mother: 7_031_001, father: 7_031_002, pupil: 7_031_003, stranger: 7_031_004 };

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let teacherToken = '';
let otherTeacherToken = '';
let groupId = '';
/** Ona, ota va oʻzi botda. */
let studentId = '';
/** Ota-onasi va oʻzi botda emas. */
let offlineId = '';
/** Faqat oʻzi botda. */
let aloneId = '';
let strangerKidId = '';
const uid: Record<string, string> = {};

const call = (method: 'GET' | 'POST', url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });

const internal = (path: string, payload: object, token: string = TEST_ENV.INTERNAL_API_TOKEN) =>
  t.app.inject({
    method: 'POST',
    url: `/internal/absence/${path}`,
    payload,
    headers: { 'x-internal-token': token },
  });

const answer = async (telegramId: number, askId: string, kind: string, text?: string) =>
  (await internal('answer', { telegramId: String(telegramId), askId, kind, text })).json<{
    status: string;
  }>().status;

/** Bir guruhda bir kunda bir vaqtga ikki dars boʻlmaydi — har dars yangi daqiqada. */
let minute = 0;
const nextStart = () => `00:${String(++minute).padStart(2, '0')}`;

async function lessonOn(date: string, startTime = nextStart()): Promise<string> {
  const endTime = `${startTime.slice(0, 3)}${String(Number(startTime.slice(3)) + 1).padStart(2, '0')}`;
  const [l] = await db
    .insert(lessons)
    .values({ groupId, date, startTime, endTime, status: 'scheduled' })
    .returning();
  return l!.id;
}

const mark = (lessonId: string, sid: string, status: string) =>
  call('POST', `attendance/lessons/${lessonId}`, teacherToken, {
    items: [{ studentId: sid, status }],
  });

const process_ = (lessonId: string, sid: string) =>
  t.app.get(AttendanceNoticeProcessor).process({ lessonId, studentId: sid });

const sent = (lessonId: string, prefix = 'att') =>
  db
    .select()
    .from(notifications)
    .where(like(notifications.dedupeKey, `${prefix}:${lessonId}:%`));

const askOf = async (lessonId: string) =>
  (await db.select().from(absenceAsks).where(eq(absenceAsks.lessonId, lessonId)))[0]!;

/** Kelmadi → oyna oʻtdi → soʻrov ketdi. */
async function asked(sid = studentId): Promise<{ lessonId: string; askId: string }> {
  const lessonId = await lessonOn(TODAY);
  await mark(lessonId, sid, 'absent');
  await process_(lessonId, sid);
  return { lessonId, askId: (await askOf(lessonId)).id };
}

const records = async (lessonId: string, token = teacherToken) =>
  (await call('GET', `attendance/lessons/${lessonId}`, token)).json<LessonAttendance>();

async function person(role: 'guardian' | 'student', phone: string, telegramId?: number) {
  const id = await createUserWithRole(db, role, phone);
  if (telegramId)
    await db
      .update(users)
      .set({ telegramId: BigInt(telegramId) })
      .where(eq(users.id, id));
  return id;
}

async function pupil(fullName: string, parents: { phone: string; relation: string }[]) {
  const admin = tokens.get('admin')!;
  const res = await call('POST', 'students', admin, {
    fullName,
    guardians: parents.map((p) => ({ fullName: `Ota-ona ${p.phone}`, ...p })),
  });
  const s = res.json<{ id: string; guardians: { guardianId: string; phone: string }[] }>();
  for (const g of s.guardians)
    if (uid[g.phone])
      await db
        .update(guardians)
        .set({ userId: uid[g.phone]! })
        .where(eq(guardians.id, g.guardianId));
  await call('POST', 'enrollments', admin, {
    studentId: s.id,
    groupId,
    startDate: addDays(TODAY, -14),
  });
  return s.id;
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const admin = tokens.get('admin')!;
  const teacherId = await createUserWithRole(db, 'teacher');
  teacherToken = await tokenFor(t, db, teacherId, 'teacher');
  otherTeacherToken = await tokenFor(t, db, await createUserWithRole(db, 'teacher'), 'teacher');
  const course = { name: 'T535', defaultMonthlyPrice: '500000', lessonDurationMin: 60 };
  const courseId = (await call('POST', 'courses', admin, course)).json<{ id: string }>().id;
  groupId = (
    await call('POST', 'groups', admin, {
      courseId,
      name: '9-A matematika',
      maxStudents: 10,
      startDate: addDays(TODAY, -14),
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    })
  ).json<{ id: string }>().id;

  uid['+998905350001'] = await person('guardian', '+998905350001', TG.mother);
  uid['+998905350002'] = await person('guardian', '+998905350002', TG.father);
  uid['+998905350003'] = await person('guardian', '+998905350003', TG.stranger);
  uid['pupil'] = await person('student', '+998905350004', TG.pupil);
  uid['alone'] = await person('student', '+998905350005', 7_031_005);

  studentId = await pupil('Sardor Karimov', [
    { phone: '+998905350001', relation: 'mother' },
    { phone: '+998905350002', relation: 'father' },
  ]);
  strangerKidId = await pupil('Begona Bola', [{ phone: '+998905350003', relation: 'mother' }]);
  offlineId = await pupil('Botsiz Bola', [{ phone: '+998905350009', relation: 'mother' }]);
  aloneId = await pupil('Yolgʻiz Bola', [{ phone: '+998905350010', relation: 'father' }]);
  await db.update(students).set({ userId: uid['pupil']! }).where(eq(students.id, studentId));
  await db.update(students).set({ userId: uid['alone']! }).where(eq(students.id, aloneId));
});

afterEach(() => vi.restoreAllMocks());

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('BR-31a: «Nega kelmadi?» — kimga va qachon', () => {
  it('ota-ona va oʻquvchidan soʻraladi: uch tugma, ilova tugmasi yoʻq', async () => {
    const { lessonId, askId } = await asked();
    const rows = await sent(lessonId);
    expect(rows.map((r) => r.userId).sort()).toEqual(
      [uid['+998905350001'], uid['+998905350002'], uid['pupil']].sort(),
    );
    const mother = rows.find((r) => r.userId === uid['+998905350001'])!;
    expect(mother.body).toBe('Sardor Karimov bugun 9-A matematika darsiga kelmadi. Nega kelmadi?');
    const own = rows.find((r) => r.userId === uid['pupil'])!;
    expect(own.body).toBe('Siz bugun 9-A matematika darsiga kelmadingiz. Nega?');
    expect(mother.payload).toMatchObject({
      appButton: false,
      actions: [
        [
          { text: 'Kasal', data: `abr:${askId}:s` },
          { text: 'Oilaviy sabab', data: `abr:${askId}:f` },
          { text: 'Boshqa', data: `abr:${askId}:o` },
        ],
      ],
    });
  });

  it('BR-31: oyna ichida «Keldi»ga tuzatilsa — hech kimga bormaydi, soʻrov ochilmaydi', async () => {
    const lessonId = await lessonOn(TODAY);
    await mark(lessonId, studentId, 'absent');
    await mark(lessonId, studentId, 'present');
    await process_(lessonId, studentId);
    expect(await sent(lessonId)).toEqual([]);
    expect(await askOf(lessonId)).toBeUndefined();
  });

  it('ota-onasi botda yoʻq — oʻzidan soʻraladi; hech kim yoʻq — «sababi aytilmagan»', async () => {
    const alone = await asked(aloneId);
    const toAlone = (await sent(alone.lessonId)).filter((n) => n.status === 'queued');
    expect(toAlone.map((n) => n.userId)).toEqual([uid['alone']]);

    const lessonId = await lessonOn(TODAY);
    await mark(lessonId, offlineId, 'absent');
    await process_(lessonId, offlineId);
    expect(await askOf(lessonId)).toBeUndefined();
    expect((await records(lessonId)).records[0]).toMatchObject({
      status: 'absent',
      absenceReasons: [],
    });
  });

  it('eski dars (2 kun oldin) va qayta saqlangan «kelmadi» — hech kimga xabar ketmaydi', async () => {
    const lessonId = await lessonOn(addDays(TODAY, -2));
    await call('POST', `attendance/lessons/${lessonId}`, tokens.get('admin')!, {
      changeReason: 'Keyin belgilandi',
      items: [{ studentId, status: 'absent' }],
    });
    await process_(lessonId, studentId);
    expect(await sent(lessonId)).toEqual([]);

    const service = t.app.get(AttendanceNoticeService);
    const schedule = vi.spyOn(service, 'scheduleNotice').mockResolvedValue();
    const event = { lessonId, studentId, status: 'absent', markedAt: new Date().toISOString() };
    await service.handleAttendanceMarked({ ...event, previousStatus: 'absent', lateMinutes: null });
    expect(schedule).not.toHaveBeenCalled();
  });

  it('sokin soat: 22:30 dagi «kelmadi» ertalab 08:00 ga qoldiriladi, kunduzi — 3 daqiqa', async () => {
    const add = vi
      .spyOn(t.app.get(QueueService).queue(QUEUES.attendanceNotice), 'add')
      .mockResolvedValue({} as never);
    const clock = vi.spyOn(t.app.get<Clock>(CLOCK_TOKEN), 'nowMs');
    const service = t.app.get(AttendanceNoticeService);
    clock.mockReturnValue(tashkentInstant(TODAY, '22:30').getTime());
    await service.scheduleNotice(groupId, studentId);
    clock.mockReturnValue(tashkentInstant(TODAY, '15:00').getTime());
    await service.scheduleNotice(groupId, studentId);
    expect(add.mock.calls.map((c) => c[2]?.delay)).toEqual([9.5 * 3_600_000, 180_000]);
  });
});

describe('BR-31a: javob', () => {
  it('ikkalasi har xil aytsa — ikkalasi ham koʻrinadi; qayta javob oʻzinikini almashtiradi', async () => {
    const { lessonId, askId } = await asked();
    expect(await answer(TG.mother, askId, 'family')).toBe('saved');
    expect(await answer(TG.mother, askId, 'sick')).toBe('saved');
    expect(await answer(TG.pupil, askId, 'other', 'Uxlab qoldim')).toBe('saved');
    const said = [
      { kind: 'sick', text: null, by: 'mother' },
      { kind: 'other', text: 'Uxlab qoldim', by: 'student' },
    ];
    const rec = (await records(lessonId)).records[0];
    expect(rec).toMatchObject({ status: 'absent', absenceReasons: said });

    // Administrator (kun nazorati) va davomat tarixida ham.
    const admin = tokens.get('admin')!;
    const day = (await call('GET', `attendance/day?date=${TODAY}`, admin)).json<{
      absentees: { lessonId: string; absenceReasons?: unknown }[];
    }>();
    expect(day.absentees.find((a) => a.lessonId === lessonId)?.absenceReasons).toEqual(said);
    const history = (
      await call('GET', `attendance/history?studentId=${studentId}`, teacherToken)
    ).json<{ lessonId: string; absenceReasons?: unknown }[]>();
    expect(history.find((h) => h.lessonId === lessonId)?.absenceReasons).toEqual(said);
    // Oila aʼzosiga boshqasining javobi berilmaydi.
    const pupilToken = await tokenFor(t, db, uid['pupil']!, 'student');
    const own = (await call('GET', `attendance/history?studentId=${studentId}`, pupilToken)).json<
      { lessonId: string; absenceReasons?: unknown }[]
    >();
    expect(own.find((h) => h.lessonId === lessonId)).not.toHaveProperty('absenceReasons');
  });

  it('oila chegarasi: boshqa ota-ona, notanish Telegram va yoʻq soʻrov — javob yozilmaydi', async () => {
    const { lessonId, askId } = await asked();
    expect(await answer(TG.stranger, askId, 'sick')).toBe('gone');
    expect(await answer(999_999, askId, 'sick')).toBe('gone');
    expect(await answer(TG.mother, strangerKidId, 'sick')).toBe('gone');
    expect((await records(lessonId)).records[0]?.absenceReasons).toEqual([]);
  });

  it('guruh chegarasi: boshqa guruh ustozi sababni koʻrmaydi', async () => {
    const { lessonId } = await asked();
    const res = await call('GET', `attendance/lessons/${lessonId}`, otherTeacherToken);
    expect([403, 404]).toContain(res.statusCode);
  });

  it('davomat «Keldi»ga tuzatilgan — `closed`; matnsiz «Boshqa» — 400; tokensiz — 401', async () => {
    const { lessonId, askId } = await asked();
    await mark(lessonId, studentId, 'present');
    expect(await answer(TG.mother, askId, 'sick')).toBe('closed');
    const body = { telegramId: String(TG.mother), askId, kind: 'other' };
    expect((await internal('answer', body)).statusCode).toBe(400);
    expect((await internal('answer', { ...body, kind: 'sick' }, 'x')).statusCode).toBe(401);
  });
});

describe('BR-31a: ertasi kuni bir marta takror', () => {
  const yesterday = (askId: string) =>
    db
      .update(absenceAsks)
      .set({ askedAt: tashkentInstant(addDays(TODAY, -1), '15:00') })
      .where(eq(absenceAsks.id, askId));
  const reask = () => t.app.get(AbsenceAskService).reaskDue();

  it('javobsiz — ertasi kuni ikkalasidan bir marta; ikkinchi ishga tushishda — yoʻq', async () => {
    const { lessonId, askId } = await asked();
    await reask();
    expect(await sent(lessonId, 'att-again')).toEqual([]); // shu kuni — erta
    await yesterday(askId);
    await reask();
    const again = await sent(lessonId, 'att-again');
    expect(again).toHaveLength(3);
    expect(again[0]?.body).toContain('Sababi hali aytilmagan');
    await reask();
    expect(await sent(lessonId, 'att-again')).toHaveLength(3);
  });

  it('bittasi javob bergan yoki davomat tuzatilgan — hech kimdan qayta soʻralmaydi', async () => {
    const answered = await asked();
    await answer(TG.pupil, answered.askId, 'sick');
    await yesterday(answered.askId);
    const fixed = await asked();
    await mark(fixed.lessonId, studentId, 'present');
    await yesterday(fixed.askId);
    await reask();
    expect(await sent(answered.lessonId, 'att-again')).toEqual([]);
    expect(await sent(fixed.lessonId, 'att-again')).toEqual([]);
  });

  it('bu imkoniyatdan oldingi «kelmadi»lar (soʻrovi yoʻq) — hech qachon soʻralmaydi', async () => {
    const lessonId = await lessonOn(addDays(TODAY, -1));
    const [teacher] = await db.select({ id: users.id }).from(users).limit(1);
    await db
      .insert(attendance)
      .values({ lessonId, studentId, status: 'absent', markedBy: teacher!.id });
    await reask();
    expect(await sent(lessonId, 'att-again')).toEqual([]);
    expect(await db.select().from(absenceReasons).limit(0)).toEqual([]);
  });
});

describe('FR-ATT-7: «Darsga kelolmayman»', () => {
  const post = (token: string, sid: string, date: string, reason = 'Kasal') =>
    call('POST', 'attendance/absence-notices', token, { studentId: sid, date, reason });
  const tomorrow = addDays(TODAY, 1);

  it('oʻquvchi oʻzi uchun aytadi va kunini koʻradi; begona uchun — 404; ustoz — 403', async () => {
    const token = await tokenFor(t, db, uid['pupil']!, 'student');
    await lessonOn(tomorrow, '09:00');
    expect((await post(token, studentId, tomorrow)).statusCode).toBe(201);
    expect((await post(token, studentId, tomorrow, 'Shifokorga boraman')).statusCode).toBe(201);
    const rows = await db
      .select()
      .from(absenceNotices)
      .where(and(eq(absenceNotices.studentId, studentId), eq(absenceNotices.date, tomorrow)));
    expect(rows.map((r) => r.reason)).toEqual(['Shifokorga boraman']);

    const days = await call('GET', `attendance/absence-notices/days?studentId=${studentId}`, token);
    expect(days.json<{ items: unknown[] }>().items).toContainEqual({
      date: tomorrow,
      lessons: [{ startTime: '09:00', groupName: '9-A matematika' }],
      reason: 'Shifokorga boraman',
    });
    expect((await post(token, strangerKidId, tomorrow)).statusCode).toBe(404);
    const alien = `attendance/absence-notices/days?studentId=${strangerKidId}`;
    expect((await call('GET', alien, token)).statusCode).toBe(404);
    expect((await post(teacherToken, studentId, tomorrow)).statusCode).toBe(403);
    expect((await call('GET', alien, teacherToken)).statusCode).toBe(403);
    // Roʻyxatda faqat oʻzi aytganlari.
    const parent = await tokenFor(t, db, uid['+998905350003']!, 'guardian');
    const list = await call('GET', 'attendance/absence-notices', parent);
    expect(list.json<{ items: unknown[] }>().items).toEqual([]);
  });

  it('oʻtgan kun va boshlangan dars uchun oldindan aytib boʻlmaydi', async () => {
    vi.spyOn(t.app.get<Clock>(CLOCK_TOKEN), 'now').mockReturnValue(tashkentInstant(TODAY, '23:55'));
    const token = await tokenFor(t, db, uid['alone']!, 'student');
    const past = await post(token, aloneId, addDays(TODAY, -1));
    expect(past.json<{ code: string }>().code).toBe('ABSENCE_DATE_PAST');
    await lessonOn(TODAY);
    const started = await post(token, aloneId, TODAY);
    expect(started.statusCode).toBe(409);
    expect(started.json<{ code: string }>().code).toBe('ABSENCE_LESSON_STARTED');
  });

  it('oldindan aytgan — «sababli» oʻzi chiqadi va sababi soʻralmaydi; dars boshlangach aytgani — yoʻq', async () => {
    const lessonId = await lessonOn(TODAY);
    const notice = { branchId: '', guardianUserId: uid['pupil']!, date: TODAY, reason: 'Toʻy' };
    const [g] = await db.select().from(absenceNotices).limit(1);
    notice.branchId = g!.branchId;
    await db.insert(absenceNotices).values([
      { ...notice, studentId, createdAt: tashkentInstant(addDays(TODAY, -1), '20:00') },
      { ...notice, studentId: strangerKidId, createdAt: tashkentInstant(TODAY, '23:30') },
    ]);
    const before = (await records(lessonId)).expectedStudents;
    const reasonOf = (id: string) => before.find((s) => s.id === id);
    expect(reasonOf(studentId)).toMatchObject({
      advanceAbsenceReason: 'Toʻy',
      advanceAbsenceSource: 'notice',
    });
    expect(reasonOf(strangerKidId)?.advanceAbsenceReason).toBeNull();

    await mark(lessonId, studentId, 'absent');
    await mark(lessonId, strangerKidId, 'absent');
    const status = new Map((await records(lessonId)).records.map((r) => [r.studentId, r.status]));
    expect(status.get(studentId)).toBe('excused');
    expect(status.get(strangerKidId)).toBe('absent');
    await process_(lessonId, studentId);
    expect(await sent(lessonId)).toEqual([]);
    await db.delete(absenceNotices).where(eq(absenceNotices.date, TODAY));
  });

  it('bot: oʻz farzandi va kunlari; saqlash; begona bola — `gone`; oʻtgan kun — `late`', async () => {
    const res = await internal('options', { telegramId: String(TG.mother) });
    expect(res.statusCode, res.body).toBe(200);
    const options = res.json<{
      students: { id: string; self: boolean; days: { date: string }[] }[];
    }>();
    expect(options.students.map((s) => [s.id, s.self])).toEqual([[studentId, false]]);
    expect(options.students[0]?.days.map((d) => d.date)).toContain(tomorrow);
    const own = await internal('options', { telegramId: String(TG.pupil) });
    expect(own.json<{ students: { self: boolean }[] }>().students).toMatchObject([{ self: true }]);

    const say = async (sid: string, date: string) =>
      (
        await internal('notice', {
          telegramId: String(TG.mother),
          studentId: sid,
          date,
          kind: 'family',
        })
      ).json<{ status: string }>().status;
    expect(await say(studentId, tomorrow)).toBe('saved');
    expect(await say(strangerKidId, tomorrow)).toBe('gone');
    expect(await say(studentId, addDays(TODAY, -1))).toBe('late');
  });
});
