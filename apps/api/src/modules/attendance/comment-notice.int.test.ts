import {
  closeDb,
  createDb,
  type Database,
  guardians,
  lessons,
  notifications,
  outboxEvents,
  seed,
  teacherComments,
  users,
} from '@lg/db';
import { addDays, type Clock, formatDateToYmd } from '@lg/domain';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { QUEUES, QueueService } from '../../common/queue/queue.service.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { AttendanceNoticeProcessor } from './attendance-notice.processor.js';
import { AttendanceNoticeService } from './attendance-notice.service.js';

const TODAY = formatDateToYmd(new Date());
const START = addDays(TODAY, -14);
const PHONE = '+998909998878';

let t: TestApp;
let db: Database;
let clock: Clock;
let teacherToken: string;
let parentUserId: string;
let groupId: string;
let studentId: string;
let noticeService: AttendanceNoticeService;
let noticeProcessor: AttendanceNoticeProcessor;

const at = (iso: string) => {
  const now = new Date(iso);
  vi.spyOn(clock, 'now').mockImplementation(() => new Date(now));
  vi.spyOn(clock, 'nowMs').mockImplementation(() => now.getTime());
  vi.spyOn(clock, 'today').mockImplementation(() => formatDateToYmd(now));
};

const call = (url: string, token: string, payload: object) =>
  t.app.inject({
    method: 'POST',
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const create = async (url: string, token: string, payload: object) =>
  (await call(url, token, payload)).json<{ id: string }>().id;

const lessonAt = async (hour: number, date = TODAY) => {
  const hh = String(hour).padStart(2, '0');
  const row = { groupId, date, startTime: `${hh}:00`, endTime: `${hh}:50` };
  const [l] = await db.insert(lessons).values(row).returning();
  return l!.id;
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  // Token berilishidan oldin: aks holda tunda 15 daqiqalik token soat 12 da eskirgan boʻladi.
  clock = t.app.get<Clock>(CLOCK_TOKEN);
  at(`${TODAY}T12:00:00+05:00`);
  const admin = (await tokensForAllRoles(t, db)).get('admin')!;
  const teacherId = await createUserWithRole(db, 'teacher');
  teacherToken = await tokenFor(t, db, teacherId, 'teacher');
  noticeService = t.app.get(AttendanceNoticeService);
  noticeProcessor = t.app.get(AttendanceNoticeProcessor);

  const courseId = await create('courses', admin, {
    name: 'Matematika',
    defaultMonthlyPrice: '800000',
    lessonDurationMin: 50,
  });
  groupId = await create('groups', admin, {
    courseId,
    name: 'SAT-M1',
    maxStudents: 20,
    startDate: START,
    monthlyPrice: '800000',
    teachers: [{ teacherId, role: 'main' }],
  });
  parentUserId = await createUserWithRole(db, 'guardian', PHONE);
  await db.update(users).set({ telegramId: 7_000_114n }).where(eq(users.id, parentUserId));
  studentId = await create('students', admin, {
    fullName: 'Anvar Qodirov',
    guardians: [{ fullName: 'Vali Qodirov', phone: PHONE, relation: 'father' }],
  });
  await db.update(guardians).set({ userId: parentUserId });
  await call('enrollments', admin, { studentId, groupId, startDate: START });
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-556, BR-31b: davomat bilan yozilgan ustoz izohi ota-ona botiga boradi', () => {
  const NOTE = '3-misolni qayta ishlasin';
  const queue = () => t.app.get(QueueService).queue(QUEUES.attendanceNotice);
  const write = (id: string, comments: object[]) =>
    call(`grades/lessons/${id}`, teacherToken, { grades: [], comments });
  const mark = (id: string, item: object) =>
    call(`attendance/lessons/${id}`, teacherToken, { items: [{ studentId, ...item }] });
  /** Shu dars izohlari boʻyicha yozilgan outbox hodisalari. */
  const announced = async (id: string) => {
    const rows = await db.select().from(teacherComments).where(eq(teacherComments.lessonId, id));
    const events = await db
      .select()
      .from(outboxEvents)
      .where(eq(outboxEvents.type, 'TeacherCommentAdded'));
    const ids = new Set(rows.map((r) => r.id));
    return events.map((e) => String(e.payload['commentId'])).filter((c) => ids.has(c));
  };
  const told = (commentId: string) =>
    db
      .select()
      .from(notifications)
      .where(like(notifications.dedupeKey, `cmt:${commentId}:%`));
  const guardian = { studentId: '', text: NOTE, visibility: 'guardian' };
  const comment = (over: object = {}) => ({ ...guardian, studentId, ...over });

  it('kelgan oʻquvchi: izoh bir marta boradi, qayta saqlash va takror job — yangi xabar emas', async () => {
    at(`${TODAY}T12:00:00+05:00`);
    const id = await lessonAt(8);
    await mark(id, { status: 'present' });
    expect((await write(id, [comment()])).statusCode).toBe(201);
    await write(id, [comment()]);
    const [commentId, ...more] = await announced(id);
    expect(more).toEqual([]);

    await noticeProcessor.process({ commentId: commentId! });
    await noticeProcessor.process({ commentId: commentId! });
    const rows = await told(commentId!);
    expect(rows.map((n) => [n.userId, n.type])).toEqual([[parentUserId, 'grade_recorded']]);
    expect(rows[0]?.title).toBe('Ustoz izohi');
    expect(rows[0]?.body).toBe(`Anvar Qodirov, bugun SAT-M1 darsi:\n${NOTE}`);
  });

  it('ichki izoh ota-onaga ketmaydi', async () => {
    const id = await lessonAt(9);
    await write(id, [comment({ visibility: 'internal' })]);
    expect(await announced(id)).toEqual([]);
  });

  it('«kechikdi» xabari izohni olib ketgan boʻlsa — ikkinchi xabar yoʻq', async () => {
    const id = await lessonAt(10);
    await mark(id, { status: 'late', lateMinutes: 30 });
    await write(id, [comment()]);
    await noticeProcessor.process({ lessonId: id, studentId });
    const [commentId] = await announced(id);
    await noticeProcessor.process({ commentId: commentId! });
    expect(await told(commentId!)).toEqual([]);
  });

  it('BR-31: tuzatish oynasidan keyin, sokin soatda — ertalab 08:00 dan keyin', async () => {
    at(`${TODAY}T12:00:00+05:00`);
    await noticeService.scheduleComment('11111111-1111-4111-8111-111111111111');
    const day = await queue().getJob('att-comment-11111111-1111-4111-8111-111111111111');
    expect(day?.delay).toBe(3 * 60_000 + 30_000);
    at(`${TODAY}T22:00:00+05:00`);
    await noticeService.scheduleComment('22222222-2222-4222-8222-222222222222');
    const night = await queue().getJob('att-comment-22222222-2222-4222-8222-222222222222');
    expect(night?.delay).toBe(10 * 3_600_000 + 30_000);
    at(`${TODAY}T12:00:00+05:00`);
  });

  it('eski dars izohi (kechadan oldin) botga ketmaydi, ilovada qoladi', async () => {
    const id = await lessonAt(8, addDays(TODAY, -3));
    await write(id, [comment()]);
    const [commentId] = await announced(id);
    await noticeProcessor.process({ commentId: commentId! });
    expect(await told(commentId!)).toEqual([]);
  });
});
