import {
  closeDb,
  createDb,
  type Database,
  enrollments,
  invoiceLines,
  invoices,
  lessons,
  seed,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, eq, gt } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { dispatchEvents } from '../../test/dispatch-event.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { createUserWithRole, tokenFor } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { BillingGeneratorService } from './billing-generator.service.js';

/** T-542: guruh almashish, yakunlash va qoplovchi dars — oy yoʻqolmaydi ham, ikki marta ham emas. */
let t: TestApp;
let db: Database;
let token = '';
let courseId = '';
let directorId = '';
let today = '2026-12-10';
let n = 0;
const [DEC, JAN] = ['2026-12', '2027-01'];
const DAYS = ['01', '04', '08', '11', '15', '18', '22', '25', '28', '30'];

/** Soatni surish; token muddati ham shu soat boʻyicha. */
const at = async (date: string) => {
  today = date;
  token = await tokenFor(t, db, directorId, 'director');
};
const call = (method: 'POST' | 'DELETE', url: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    ...(payload ? { payload } : {}),
    headers: {
      authorization: `Bearer ${token}`,
      'idempotency-key': `gc-${process.pid}-${++n}`,
    },
  });
const ok = async (method: 'POST' | 'DELETE', url: string, payload?: object) => {
  const res = await call(method, url, payload);
  expect(res.statusCode, res.body).toBeLessThan(300);
  return res.body ? res.json<{ id: string }>().id : '';
};
/** Amal va uning hodisalari (worker oʻrniga). */
const run = async (method: 'POST' | 'DELETE', url: string, payload?: object) => {
  const id = await ok(method, url, payload);
  for (const type of [
    'EnrollmentCreated',
    'GroupFinished',
    'GroupResumed',
    'EnrollmentEnded',
  ] as const)
    await dispatchEvents(t, db, type);
  return id;
};
const newGroup = async (monthlyPrice: string) => {
  const id = await ok('POST', 'groups', {
    courseId,
    name: `G-${++n}`,
    maxStudents: 20,
    startDate: '2026-10-01',
    monthlyPrice,
  });
  await ok('POST', `groups/${id}/status`, { status: 'active' });
  const slot = { groupId: id, startTime: '14:00', endTime: '15:20' };
  await db
    .insert(lessons)
    .values([DEC, JAN].flatMap((m) => DAYS.map((d) => ({ ...slot, date: `${m}-${d}` }))));
  return id;
};
const joined = async (groupId: string, startDate: string) => {
  const id = await ok('POST', 'students', { fullName: `Oʻquvchi ${++n}` });
  const e = await run('POST', 'enrollments', { studentId: id, groupId, startDate });
  return { id, e };
};
const transfer = (e: string, toGroupId: string, date: string) =>
  run('POST', `enrollments/${e}/transfer`, { toGroupId, date });
const setStatus = (groupId: string, status: string) =>
  run('POST', `groups/${groupId}/status`, { status });
const generate = (p: string) => t.app.get(BillingGeneratorService).generateMonthlyInvoices(p);
const month = async (studentId: string, period: string) =>
  (
    await db
      .select({ groupId: enrollments.groupId, amount: invoiceLines.amount })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .innerJoin(enrollments, eq(enrollments.id, invoiceLines.enrollmentId))
      .where(
        and(
          eq(invoices.studentId, studentId),
          eq(invoices.period, period),
          gt(invoiceLines.amount, 0n),
        ),
      )
  ).map((r) => [r.groupId, r.amount]);
const member = async (id: string) =>
  (await db.select().from(enrollments).where(eq(enrollments.id, id)))[0];

beforeAll(async () => {
  t = await createRealTestApp();
  const clock = t.app.get<Clock>(CLOCK_TOKEN);
  vi.spyOn(clock, 'today').mockImplementation(() => today);
  vi.spyOn(clock, 'now').mockImplementation(() => new Date(`${today}T06:00:00Z`));
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  directorId = await createUserWithRole(db, 'director');
  await at(today);
  courseId = await ok('POST', 'courses', {
    name: 'T-542',
    defaultMonthlyPrice: '600000',
    lessonDurationMin: 80,
  });
});
beforeEach(() => at('2026-12-10'));
afterEach(() => expectMoneyInvariants(db));
afterAll(async () => {
  vi.restoreAllMocks();
  await closeDb(db);
  await t.close();
});

describe('T-542: xato koʻchirish olib tashlansa (Q-96, Q-103)', () => {
  it('BR-4: eski guruhiga qaytadi; toʻgʻri guruhga koʻchirilsa ham oy bitta', async () => {
    const [a, b, c] = [
      await newGroup('600000'),
      await newGroup('400000'),
      await newGroup('500000'),
    ];
    const s = await joined(a, '2026-12-01');
    const wrong = await transfer(s.e, b, '2026-12-10');
    await run('DELETE', `billing/enrollments/${wrong}`);
    expect(await member(s.e)).toMatchObject({ endDate: null, endReason: null });
    expect(await month(s.id, DEC)).toEqual([[a, 600_000n]]);
    await transfer(s.e, c, '2026-12-11');
    expect(await month(s.id, DEC)).toEqual([[a, 600_000n]]);
  });

  it('keyingi oyda olib tashlansa — shu oy eski guruhida yoziladi', async () => {
    const [a, b] = [await newGroup('600000'), await newGroup('400000')];
    const s = await joined(a, '2026-12-01');
    const wrong = await transfer(s.e, b, '2026-12-20');
    await generate(JAN);
    await at('2027-01-03');
    await run('DELETE', `billing/enrollments/${wrong}`);
    expect(await month(s.id, JAN)).toEqual([[a, 600_000n]]);
  });

  it('eski guruh yakunlangan yoki oʻquvchi keyin ketgan boʻlsa — qayta ochilmaydi', async () => {
    const [a, b] = [await newGroup('600000'), await newGroup('400000')];
    const [s, left] = [await joined(a, '2026-12-01'), await joined(a, '2026-12-01')];
    const moved = await transfer(s.e, b, '2026-12-10');
    const gone = await transfer(left.e, b, '2026-12-10');
    await run('POST', `enrollments/${gone}/end`, { endDate: '2026-12-10', reason: 'left' });
    await run('DELETE', `billing/enrollments/${gone}`);
    expect(await member(left.e)).toMatchObject({ endReason: 'transferred' });
    await setStatus(a, 'finished');
    await run('DELETE', `billing/enrollments/${moved}`);
    expect(await member(s.e)).toMatchObject({ endReason: 'transferred' });
  });
});

describe('T-542: koʻchish oyi hisobsiz qolmaydi (BR-3, Q-102, Q-103)', () => {
  it('rejalangan koʻchishdan oldin eski guruh yakunlansa — oy yangi guruhda', async () => {
    const [a, b] = [await newGroup('600000'), await newGroup('400000')];
    const s = await joined(a, '2026-12-01');
    await transfer(s.e, b, '2027-01-15');
    await at('2026-12-28');
    await setStatus(a, 'finished');
    expect(await member(s.e)).toMatchObject({ endDate: '2026-12-28', endReason: 'transferred' });
    today = '2027-01-01';
    await generate(JAN);
    // 10 darsdan 6 tasi qolgan (15-sanadan)
    expect(await month(s.id, JAN)).toEqual([[b, 240_000n]]);
  });

  it('toʻxtatilgan guruhdan (oy yozilmagan) koʻchsa — yangisida darhol', async () => {
    const [a, b] = [await newGroup('600000'), await newGroup('400000')];
    await setStatus(a, 'paused');
    const s = await joined(a, '2026-12-01');
    expect(await month(s.id, DEC)).toEqual([]);
    await transfer(s.e, b, '2026-12-11');
    // 10 darsdan 7 tasi qolgan (11-sanadan)
    expect(await month(s.id, DEC)).toEqual([[b, 280_000n]]);
  });
});

describe('T-542: qoplovchi dars', () => {
  it('BR-5: oʻzi ham bekor qilinsa — asl dars krediti beriladi', async () => {
    const a = await newGroup('600000');
    const s = await joined(a, '2026-12-01');
    const [l] = await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(and(eq(lessons.groupId, a), eq(lessons.date, '2026-12-18')));
    await run('POST', `lessons/${l!.id}/move`, {
      date: '2026-12-19',
      startTime: '10:00',
      endTime: '11:20',
      reason: null,
    });
    const [mk] = await db.select().from(lessons).where(eq(lessons.makeupForLessonId, l!.id));
    await run('POST', `lessons/${mk!.id}/cancel`, { reason: 'Ustoz kasal', compensation: null });
    await generate(JAN);
    expect(await month(s.id, JAN)).toEqual([[a, 540_000n]]);
  });

  it('Q-102: guruh yakunlansa kelajakdagi qoʻshimcha dars bekor boʻladi', async () => {
    const a = await newGroup('600000');
    const extra = await run('POST', 'lessons', {
      groupId: a,
      date: '2026-12-19',
      startTime: '10:00',
      endTime: '11:20',
      topic: null,
    });
    await setStatus(a, 'finished');
    const [l] = await db.select().from(lessons).where(eq(lessons.id, extra));
    expect(l?.status).toBe('cancelled');
  });
});

it('BR-12: kech yozilgan eski oy toʻlovda birinchi yopiladi (muddati keyin boʻlsa ham)', async () => {
  const a = await newGroup('600000');
  const s = await joined(a, '2027-01-01');
  await generate(JAN);
  await at('2027-01-20');
  const dates = { startDate: '2026-12-01', endDate: null };
  const seen = await call('POST', `billing/enrollments/${s.e}/dates/preview`, dates);
  expect(seen.statusCode, seen.body).toBe(200);
  const expected = seen
    .json<{ months: { period: string; after: string }[] }>()
    .months.map(({ period, after }) => ({ period, after }));
  await ok('POST', `billing/enrollments/${s.e}/dates`, { ...dates, expected });
  await ok('POST', 'billing/payments', { studentId: s.id, amount: '600000', method: 'cash' });
  const rows = await db.select().from(invoices).where(eq(invoices.studentId, s.id));
  expect(Object.fromEntries(rows.map((r) => [r.period, r.status]))).toEqual({
    [DEC]: 'paid',
    [JAN]: 'open',
  });
});
