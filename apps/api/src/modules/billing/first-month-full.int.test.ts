import type { FirstMonthQuote, PaymentPreview, RoleCode } from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  createDb,
  type Database,
  enrollments,
  invoiceLines,
  invoices,
  lessons,
  outboxEvents,
  seed,
  studentJoinRequests,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, desc, eq, sql } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { EventHandlers } from '../outbox/index.js';
import { BillingGeneratorService } from './billing-generator.service.js';

/** T-532 (BR-3): oy oʻrtasida kelgan — «Toʻliq oy» yoki «Qolgan darslar». */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
const TODAY = '2026-12-20';
const [DEC, JAN] = ['2026-12', '2027-01'];
/** Oyda 10 dars, 20-dan 3 tasi, 8-dan 7 tasi qoladi: 180 000 va 420 000 (narx 600 000). */
const LESSON_DAYS = ['01', '03', '06', '08', '10', '13', '17', '20', '22', '24'];
const [FULL, REST] = [600_000n, 180_000n];
const g = { a: '', b: '', cancelled: '', paused: '' };

let key = 0;
const call = (
  method: 'GET' | 'POST' | 'PATCH',
  url: string,
  payload?: object,
  role: RoleCode = 'director',
) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    ...(payload ? { payload } : {}),
    headers: {
      authorization: `Bearer ${tokens.get(role) ?? ''}`,
      'idempotency-key': `fm-${process.pid}-${++key}`,
    },
  });
const ok = async <T = { id: string }>(
  url: string,
  body: object,
  method: 'POST' | 'PATCH' = 'POST',
) => {
  const res = await call(method, url, body);
  expect(res.statusCode, res.body).toBeLessThan(300);
  return res.json<T>();
};
const student = async (fullName: string) => (await ok('students', { fullName })).id;
const enroll = async (studentId: string, extra: object = {}, groupId = g.a, startDate = TODAY) =>
  (await ok('enrollments', { studentId, groupId, startDate, ...extra })).id;

/** Worker oʻrniga; `times` — event qayta yetkazilishi. */
const deliver = async (enrollmentId: string, times = 1) => {
  const [ev] = await db
    .select()
    .from(outboxEvents)
    .where(
      and(
        eq(outboxEvents.type, 'EnrollmentCreated'),
        sql`${outboxEvents.payload}->>'enrollmentId' = ${enrollmentId}`,
      ),
    );
  if (!ev) throw new Error('EnrollmentCreated yoʻq');
  const payload = ev.payload as { enrollmentId: string; studentId: string };
  for (let i = 0; i < times; i++)
    await t.app.get(EventHandlers).dispatch({
      eventId: ev.id,
      type: 'EnrollmentCreated',
      payload,
      occurredAt: new Date().toISOString(),
    });
};
const joined = async (name: string, extra: object = {}, groupId = g.a, startDate = TODAY) => {
  const id = await student(name);
  const enrollmentId = await enroll(id, extra, groupId, startDate);
  await deliver(enrollmentId);
  return { id, enrollmentId };
};
const linesOf = async (studentId: string, period = DEC) =>
  (
    await db
      .select({ amount: invoiceLines.amount })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .where(and(eq(invoices.studentId, studentId), eq(invoices.period, period)))
  ).map((l) => l.amount);
const row = async (id: string) =>
  (await db.select().from(enrollments).where(eq(enrollments.id, id)))[0];
const quote = async (groupId: string, startDate: string) =>
  (
    await call('GET', `billing/first-month?groupId=${groupId}&startDate=${startDate}`)
  ).json<FirstMonthQuote>();
const setStart = (s: { id: string; enrollmentId: string }, startDate: string) =>
  ok(`billing/students/${s.id}/setup`, {
    enrollments: [{ enrollmentId: s.enrollmentId, startDate }],
  });
const generate = (period: string) =>
  t.app.get(BillingGeneratorService).generateMonthlyInvoices(period);

let courseId = '';
const newGroup = async (name: string, monthlyPrice: string) => {
  const { id: groupId } = await ok('groups', {
    courseId,
    name: `F-${name}`,
    maxStudents: 50,
    startDate: '2026-10-01',
    monthlyPrice,
  });
  const at = { groupId, startTime: '14:00', endTime: '15:20' };
  await db.insert(lessons).values(LESSON_DAYS.map((d) => ({ ...at, date: `${DEC}-${d}` })));
  return groupId;
};

beforeAll(async () => {
  t = await createRealTestApp();
  vi.spyOn(t.app.get<Clock>(CLOCK_TOKEN), 'today').mockReturnValue(TODAY);
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  courseId = (
    await ok('courses', {
      name: 'Toʻliq oy kursi',
      defaultMonthlyPrice: '600000',
      lessonDurationMin: 80,
    })
  ).id;
  g.a = await newGroup('a', '600000');
  g.b = await newGroup('b', '400000');
  g.cancelled = await newGroup('bekor', '600000');
  g.paused = await newGroup('toxtagan', '600000');
  for (const status of ['active', 'paused']) await ok(`groups/${g.paused}/status`, { status });
});
afterEach(() => expectMoneyInvariants(db));
afterAll(async () => {
  vi.restoreAllMocks();
  await closeDb(db);
  await t.close();
});

describe('T-532: kelgan oy hisobi tanlovga qarab (BR-3)', () => {
  it('toʻliq oy — butun narx; kelgan sana haqiqiy, auditda tanlov; keyingi oy odatdagidek', async () => {
    const s = await joined('Toʻliq Oy', { firstMonthFull: true });
    expect(await linesOf(s.id)).toEqual([FULL]);
    expect(await row(s.enrollmentId)).toMatchObject({ startDate: TODAY, firstMonthFull: true });
    const [log] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, s.enrollmentId), eq(auditLogs.action, 'enrollment.create')))
      .orderBy(desc(auditLogs.at));
    expect(log?.after).toMatchObject({ startDate: TODAY, firstMonthFull: true });
    await generate(JAN);
    expect(await linesOf(s.id, JAN)).toEqual([FULL]);
  });

  it('qolgan darslar va eski ilova (maydonsiz) — bir xil: mutanosib', async () => {
    const rest = await joined('Qolgan Darslar', { firstMonthFull: false });
    const old = await joined('Eski Ilova');
    expect(await linesOf(rest.id)).toEqual([REST]);
    expect(await linesOf(old.id)).toEqual([REST]);
    expect((await row(old.enrollmentId))?.firstMonthFull).toBe(false);
  });

  it('ikki marta yuborilsa — 409, event qayta kelsa ham bitta hisob', async () => {
    const id = await student('Ikki Marta Bosilgan');
    const enrollmentId = await enroll(id, { firstMonthFull: true });
    const again = await call('POST', 'enrollments', {
      studentId: id,
      groupId: g.a,
      startDate: TODAY,
      firstMonthFull: true,
    });
    expect([again.statusCode, again.json<{ code: string }>().code]).toEqual([
      409,
      'ALREADY_ENROLLED',
    ]);
    await deliver(enrollmentId, 2);
    await generate(DEC);
    expect(await linesOf(id)).toEqual([FULL]);
  });

  it('generator event oʻrniga yozsa ham summa bir xil', async () => {
    const id = await student('Generator Yozgan');
    await enroll(id, { firstMonthFull: true });
    await generate(DEC);
    expect(await linesOf(id)).toEqual([FULL]);
  });

  it('BR-18: chegirma toʻliq narxdan', async () => {
    for (const [full, amount] of [
      [true, 540_000n],
      [false, 162_000n],
    ] as const) {
      const id = await student(`Chegirmali ${full}`);
      const e = await enroll(id, { firstMonthFull: full });
      await ok(`billing/enrollments/${e}/discount`, { percent: 10, reason: 'Aka-uka' }, 'PATCH');
      await deliver(e);
      expect(await linesOf(id)).toEqual([amount]);
    }
  });

  it('BR-12: oldindan toʻlov darhol qoʻllanadi; BR-40: muddat oy boshidan', async () => {
    const id = await student('Oldindan Toʻlagan');
    await ok('billing/payments', { studentId: id, amount: '250000', method: 'cash' });
    await deliver(await enroll(id, { firstMonthFull: true }));
    const [inv] = await db.select().from(invoices).where(eq(invoices.studentId, id));
    expect([inv?.total, inv?.status]).toEqual([FULL, 'partially_paid']);

    const from = async (studentId: string) =>
      (
        await call('GET', `billing/payments/preview?studentId=${studentId}&amount=1000`)
      ).json<PaymentPreview>().coverage.months[0]?.from;
    expect(await from(id)).toBe(`${DEC}-01`);
    expect(await from((await joined('Qolganiga Toʻlaydi')).id)).toBe(TODAY);
  });

  it('T-145: kelgan sana tuzatilsa — tanlov yoʻqolmaydi', async () => {
    const full = await joined('Sanasi Tuzatilgan', { firstMonthFull: true });
    await setStart(full, `${DEC}-08`);
    expect(await linesOf(full.id)).toEqual([FULL]);
    expect(await row(full.enrollmentId)).toMatchObject({
      startDate: `${DEC}-08`,
      firstMonthFull: true,
    });
    const rest = await joined('Sanasi Tuzatilgan Ikki');
    await setStart(rest, `${DEC}-08`);
    expect(await linesOf(rest.id)).toEqual([420_000n]);
  });

  it('oʻtgan yoki kelajak oy — tanlov saqlanmaydi (u yerda oʻz qoidasi bor)', async () => {
    const past = await joined('Oʻtgan Oy', { firstMonthFull: true }, g.a, '2026-11-15');
    expect((await row(past.enrollmentId))?.firstMonthFull).toBe(false);
    // Keyin shu oyga tuzatilsa — odatdagi qoida
    await setStart(past, `${DEC}-08`);
    expect(await linesOf(past.id)).toEqual([420_000n]);
    const next = await joined('Kelajak Oy', { firstMonthFull: true }, g.a, `${JAN}-10`);
    expect((await row(next.enrollmentId))?.firstMonthFull).toBe(false);
  });

  it('BR-51: sana boshqa oyga tuzatilsa — tanlov ergashmaydi (qaytarilsa ham)', async () => {
    const s = await joined('Tanlovi Eskirgan', { firstMonthFull: true });
    await setStart(s, '2026-11-15');
    expect((await row(s.enrollmentId))?.firstMonthFull).toBe(false);
  });

  it('Q-103: koʻchirilsa — oy eski guruhda toʻliq, yangi aʼzolikka tanlov oʻtmaydi', async () => {
    const s = await joined('Koʻchgan Toʻliq', { firstMonthFull: true });
    const { id: second } = await ok(`enrollments/${s.enrollmentId}/transfer`, {
      toGroupId: g.b,
      date: `${DEC}-24`,
    });
    await generate(DEC);
    await generate(JAN);
    expect(await linesOf(s.id)).toEqual([FULL]);
    expect(await linesOf(s.id, JAN)).toEqual([400_000n]);
    expect((await row(second))?.firstMonthFull).toBe(false);
  });

  it('BR-5: bekor qilingan dars krediti — toʻliq oyda ham bitta dars puli', async () => {
    const full = await joined('Krediti Toʻliq', { firstMonthFull: true }, g.cancelled);
    const rest = await joined('Krediti Qolgan', {}, g.cancelled);
    await db
      .update(lessons)
      .set({ status: 'cancelled', cancelSource: 'manual', cancelledAt: new Date() })
      .where(and(eq(lessons.groupId, g.cancelled), eq(lessons.date, `${DEC}-22`)));
    await generate(JAN);
    expect(await linesOf(full.id, JAN)).toEqual([540_000n]);
    expect(await linesOf(rest.id, JAN)).toEqual([540_000n]);
  });
});

describe('T-532: boshqa kirish yoʻllari va ruxsat', () => {
  it('«Yangi oʻquvchi» va lidni aylantirish ham tanlovni saqlaydi', async () => {
    const enrollment = { groupId: g.a, startDate: TODAY, firstMonthFull: true };
    const s = await ok('students', { fullName: 'Birga Yozilgan', phone: null, enrollment });
    const lead = await ok('leads', { fullName: 'Lid Aylangan', phone: '+998901230001' });
    const won = await ok<{ studentId: string }>(`leads/${lead.id}/convert`, { enroll: enrollment });
    for (const id of [s.id, won.studentId]) {
      const [e] = await db.select().from(enrollments).where(eq(enrollments.studentId, id));
      await deliver(e!.id);
      expect(await linesOf(id)).toEqual([FULL]);
    }
  });

  it('bot soʻrovi: Direktor tanlaydi; ustoz toʻliq oy yubora olmaydi', async () => {
    const [req] = await db
      .insert(studentJoinRequests)
      .values({
        telegramId: 990_001n,
        fullName: 'Botdan Kelgan',
        phone: '+998901230002',
        phoneVerified: true,
      })
      .returning();
    const decision = { action: 'group', groupId: g.a, confirmNew: true, firstMonthFull: true };
    const url = `students/join-requests/${req!.id}/decide`;
    expect((await call('POST', url, decision, 'teacher')).statusCode).toBe(403);
    await ok(url, decision);
    const [done] = await db
      .select()
      .from(studentJoinRequests)
      .where(eq(studentJoinRequests.id, req!.id));
    const [e] = await db
      .select()
      .from(enrollments)
      .where(eq(enrollments.studentId, done!.studentId!));
    expect(e).toMatchObject({ startDate: TODAY, firstMonthFull: true });
  });

  it('ustoz guruhga yoza olmaydi — 403', async () => {
    const id = await student('Ruxsatsiz Yozilgan');
    const body = { studentId: id, groupId: g.a, startDate: TODAY, firstMonthFull: true };
    expect((await call('POST', 'enrollments', body, 'teacher')).statusCode).toBe(403);
  });
});

describe('T-532: savol qachon soʻraladi (`askFullMonth`)', () => {
  it('faqat joriy oy oʻrtasi: summalar hisobdagidek', async () => {
    expect(await quote(g.a, TODAY)).toMatchObject({
      monthlyPrice: FULL.toString(),
      amount: REST.toString(),
      lessonsLeft: 3,
      askFullMonth: true,
    });
    for (const [why, groupId, date] of [
      ['oy boshi', g.a, `${DEC}-01`],
      ['oʻtgan oy', g.a, '2026-11-15'],
      ['kelajak oy', g.a, `${JAN}-10`],
      ['toʻxtatilgan guruh', g.paused, TODAY],
    ] as const)
      expect((await quote(groupId, date)).askFullMonth, why).toBe(false);
  });

  it('BR-39: yopiq oy — soʻralmaydi, «Toʻliq oy» yuborilsa ham hisob yozilmaydi', async () => {
    await db.insert(auditLogs).values({
      action: 'billing.debt.write_off',
      entity: 'invoice_period',
      after: { throughPeriod: DEC },
    });
    expect(await quote(g.a, TODAY)).toMatchObject({ amount: '0', askFullMonth: false });
    const s = await joined('Yopiq Oyda', { firstMonthFull: true });
    expect(await linesOf(s.id)).toEqual([]);
  });
});
