import type { EventPayloads, RoleCode } from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  invoiceLines,
  invoices,
  lessons,
  outboxEvents,
  seed,
} from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { EventHandlers } from '../outbox/index.js';
import { BillingGeneratorService } from './billing-generator.service.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
const g = { a: '', b: '' };
const today = formatDateToYmd(new Date());
const period = today.slice(0, 7);

let key = 0;
const call = (url: string, payload?: object, role: RoleCode = 'admin', method = 'POST') =>
  t.app.inject({
    method: method as 'POST',
    url: `/api/${url}`,
    ...(payload ? { payload } : {}),
    headers: {
      authorization: `Bearer ${tokens.get(role) ?? ''}`,
      'idempotency-key': `eb-${process.pid}-${++key}`,
    },
  });
const idOf = async (url: string, body: object) => (await call(url, body)).json<{ id: string }>().id;

/** Worker o'rniga: shu a'zolik event'ini (ikki marta — qayta yetkazish) iste'mol qilish. */
const deliver = async (
  enrollmentId: string,
  type: 'EnrollmentCreated' | 'EnrollmentEnded' = 'EnrollmentCreated',
) => {
  const rows = await db.select().from(outboxEvents).where(eq(outboxEvents.type, type));
  const ev = rows.find(
    (r) => (r.payload as { enrollmentId: string }).enrollmentId === enrollmentId,
  );
  if (!ev) throw new Error(`${type} yoʻq`);
  for (const _ of [1, 2])
    await t.app.get(EventHandlers).dispatch({
      eventId: ev.id,
      type,
      payload: ev.payload as EventPayloads['EnrollmentCreated'],
      occurredAt: new Date().toISOString(),
    });
};
const invoiceOf = async (studentId: string) => {
  const [inv] = await db.select().from(invoices).where(eq(invoices.studentId, studentId));
  if (!inv) return null;
  const lines = await db.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, inv.id));
  return { period: inv.period, total: inv.total, lines: lines.map((l) => l.amount).sort() };
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const course = await idOf('courses', {
    name: 'Hisob kursi',
    defaultMonthlyPrice: '600000',
    lessonDurationMin: 90,
  });
  g.a = await idOf('groups', { courseId: course, name: 'H-1', maxStudents: 20, startDate: today });
  g.b = await idOf('groups', {
    courseId: course,
    name: 'H-2',
    maxStudents: 20,
    startDate: today,
    monthlyPrice: '400000',
  });
});
afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('Q-95: guruhga yozilganda joriy oy hisobi (BR-3, BR-6)', () => {
  it('guruh ochilishidan oldin kelgan — yoziladi, joriy oy toʻliq; takroriy event — bitta qator', async () => {
    const s = await idOf('students', { fullName: 'Hisob Testov' });
    const res = await call('enrollments', {
      studentId: s,
      groupId: g.a,
      startDate: addDays(today, -40),
    });
    expect(res.statusCode).toBe(201);
    await deliver(res.json<{ id: string }>().id);
    expect(await invoiceOf(s)).toEqual({ period, total: 600000n, lines: [600000n] });
  });

  it('T-527: hisob yozilguncha `billingPending` — qarzsiz deb koʻrinmaydi; yozilgach — qarz', async () => {
    const summary = async () =>
      (await call(`billing/ledger/${id}/summary`, undefined, 'admin', 'GET')).json<{
        totalDebt: string;
        billingPending: boolean;
      }>();
    const id = await idOf('students', { fullName: 'Hisobi Kutilayotgan' });
    // Guruhsiz oʻquvchida kutiladigan hisob yoʻq
    expect(await summary()).toMatchObject({ totalDebt: '0', billingPending: false });
    const e = await idOf('enrollments', { studentId: id, groupId: g.a, startDate: today });
    expect(await summary()).toMatchObject({ totalDebt: '0', billingPending: true });
    await deliver(e);
    const after = await summary();
    expect(after.billingPending).toBe(false);
    expect(BigInt(after.totalDebt)).toBeGreaterThan(0n);
  });

  it('ikkinchi guruh — oʻsha oy hisobiga yangi qator, jami oshadi', async () => {
    const s = await idOf('students', { fullName: 'Ikki Guruh' });
    const start = `${period}-01`;
    await deliver(await idOf('enrollments', { studentId: s, groupId: g.a, startDate: start }));
    await deliver(await idOf('enrollments', { studentId: s, groupId: g.b, startDate: start }));
    expect(await invoiceOf(s)).toEqual({ period, total: 1000000n, lines: [400000n, 600000n] });
  });

  it('keyingi oydan boshlanadi — hozir hisob yoʻq (1-sanada generator)', async () => {
    const s = await idOf('students', { fullName: 'Kelajak Hisob' });
    const next = addDays(`${period}-01`, 40).slice(0, 7);
    await deliver(
      await idOf('enrollments', { studentId: s, groupId: g.a, startDate: `${next}-01` }),
    );
    expect(await invoiceOf(s)).toBeNull();
  });
});

describe('Q-96: xato yozilgan aʼzolikni olib tashlash', () => {
  const setup = async (name: string) => {
    const s = await idOf('students', { fullName: name });
    const e = await idOf('enrollments', { studentId: s, groupId: g.a, startDate: `${period}-01` });
    await deliver(e);
    return { s, e };
  };
  const remove = (e: string, role: RoleCode = 'admin') =>
    call(`billing/enrollments/${e}`, undefined, role, 'DELETE');

  it('toʻlovsiz — aʼzolik va hisob yoʻqoladi (void), qarz 0', async () => {
    const { s, e } = await setup('Xato Kiritilgan');
    expect((await remove(e)).statusCode).toBe(204);
    const [inv] = await db.select().from(invoices).where(eq(invoices.studentId, s));
    expect([inv?.total, inv?.status]).toEqual([0n, 'void']);
    const res = await call(`students/${s}/enrollments`, undefined, 'admin', 'GET');
    expect(res.json<unknown[]>()).toEqual([]);
  });

  it('BR-12: xato guruhdan olib, shu oyda toʻgʻrisiga yozilsa — hisob ochiq, toʻlov taqsimlanadi', async () => {
    const { s, e } = await setup('Qayta Yozilgan');
    expect((await remove(e)).statusCode).toBe(204);
    const start = `${period}-01`;
    await deliver(await idOf('enrollments', { studentId: s, groupId: g.b, startDate: start }));
    const [inv] = await db.select().from(invoices).where(eq(invoices.studentId, s));
    expect([inv?.total, inv?.status]).toEqual([400000n, 'open']);
    await call('billing/payments', { studentId: s, amount: '400000', method: 'cash' });
    const [paid] = await db.select().from(invoices).where(eq(invoices.studentId, s));
    expect(paid?.status).toBe('paid');
  });

  it('toʻlov tegsa — 409 ENROLLMENT_HAS_PAYMENTS; oʻqituvchi — 403', async () => {
    const { s, e } = await setup('Toʻlagan Bola');
    const pay = await call('billing/payments', { studentId: s, amount: '100000', method: 'cash' });
    expect(pay.statusCode).toBe(201);
    const res = await remove(e);
    expect([res.statusCode, res.json<{ code: string }>().code]).toEqual([
      409,
      'ENROLLMENT_HAS_PAYMENTS',
    ]);
    expect((await remove(e, 'teacher')).statusCode).toBe(403);
  });
});

it('Q-103/BR-4: oy oʻrtasiga rejalangan koʻchirish — oy faqat eski guruhda hisoblanadi', async () => {
  const s = await idOf('students', { fullName: 'Koʻchgan Testov' });
  const e = await idOf('enrollments', { studentId: s, groupId: g.a, startDate: today });
  const next = addDays(`${period}-28`, 7).slice(0, 7);
  const moved = await call(`enrollments/${e}/transfer`, { toGroupId: g.b, date: `${next}-15` });
  expect(moved.statusCode, moved.body).toBe(200);
  await t.app.get(BillingGeneratorService).generateMonthlyInvoices(next);
  const rows = await db
    .select({ enrollmentId: invoiceLines.enrollmentId, amount: invoiceLines.amount })
    .from(invoiceLines)
    .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
    .where(and(eq(invoices.studentId, s), eq(invoices.period, next)));
  expect(rows).toEqual([{ enrollmentId: e, amount: 600_000n }]);
});

describe('T-134: birinchi oy narxi oldindan (BR-3)', () => {
  const quote = (q: string, role: RoleCode = 'admin') =>
    call(`billing/first-month?${q}`, undefined, role, 'GET');

  it('qolgan darslarga mutanosib, generator bilan bir xil; dars yoʻq — toʻliq', async () => {
    const days = ['02', '05', '09', '12', '16', '19', '23', '26'];
    await db.insert(lessons).values(
      days.map((d) => ({
        groupId: g.b,
        date: `2027-02-${d}`,
        startTime: '10:00',
        endTime: '11:30',
      })),
    );
    const res = await quote(`groupId=${g.b}&startDate=2027-02-15`);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      period: '2027-02',
      monthlyPrice: '400000',
      amount: '200000',
      lessonsLeft: 4,
      lessonsTotal: 8,
      // T-532: kelajak oy — «toʻliqmi yoki qolgan darslar» soʻralmaydi
      askFullMonth: false,
    });
    const full = await quote(`groupId=${g.b}&startDate=2027-03-10`);
    expect(full.json<{ amount: string }>().amount).toBe('400000');
  });

  it('RBAC: ustoz — 403; notoʻgʻri sana — 400', async () => {
    expect((await quote(`groupId=${g.b}&startDate=2027-02-15`, 'teacher')).statusCode).toBe(403);
    expect((await quote(`groupId=${g.b}&startDate=bad`)).statusCode).toBe(400);
  });
});

describe('T-241/BR-4: guruhdan chiqish va yozilgan hisob', () => {
  const leave = async (name: string, endDate: string, pay?: string) => {
    const s = await idOf('students', { fullName: name });
    const startDate = addDays(`${period}-01`, -20);
    const e = await idOf('enrollments', { studentId: s, groupId: g.a, startDate });
    await deliver(e);
    if (pay) await call('billing/payments', { studentId: s, amount: pay, method: 'cash' });
    const res = await call(`enrollments/${e}/end`, { endDate, reason: 'left' });
    expect(res.statusCode, res.body).toBeLessThan(300);
    await deliver(e, 'EnrollmentEnded');
    const [inv] = await db.select().from(invoices).where(eq(invoices.studentId, s));
    return [inv?.total, inv?.status];
  };
  const lastMonth = addDays(`${period}-01`, -1);

  it('oʻtgan oyda ketgan, kech belgilandi — shu oy hisobi bekor', async () => {
    expect(await leave('Kech Belgilangan', lastMonth)).toEqual([0n, 'void']);
  });

  it('shu oyda ketgan — toʻliq; toʻlov tekkan hisobga tegilmaydi', async () => {
    expect(await leave('Shu Oyda Ketgan', today)).toEqual([600_000n, 'open']);
    expect(await leave('Toʻlagan Ketgan', lastMonth, '100000')).toEqual([
      600_000n,
      'partially_paid',
    ]);
  });
});

it('BR-39/Q-134: hisobdan chiqarilgan oyga keyin qoʻshilgan oʻquvchi — shu oy 0, keyingi oy toʻliq', async () => {
  const debt = (
    await call(
      `billing/debt-write-off/preview?throughPeriod=${period}`,
      undefined,
      'director',
      'GET',
    )
  ).json<{ total: string }>();
  expect(BigInt(debt.total)).toBeGreaterThan(0n);
  const body = { throughPeriod: period, reason: 'Noldan', expectedTotal: debt.total };
  expect((await call('billing/debt-write-off', body, 'director')).statusCode).toBe(201);

  const s = await idOf('students', { fullName: 'Keyin Kelgan' });
  const e = await idOf('enrollments', { studentId: s, groupId: g.a, startDate: `${period}-01` });
  await deliver(e);
  expect(await invoiceOf(s)).toBeNull();
  const generator = t.app.get(BillingGeneratorService);
  expect((await generator.generateMonthlyInvoices(period)).invoicesCreated).toBe(0);
  const quote = await call(
    `billing/first-month?groupId=${g.a}&startDate=${today}`,
    undefined,
    'admin',
    'GET',
  );
  expect(quote.json<{ amount: string }>().amount).toBe('0');

  const next = addDays(`${period}-28`, 7).slice(0, 7);
  const cover = await call(
    `billing/payments/preview?studentId=${s}&amount=600000`,
    undefined,
    'admin',
    'GET',
  );
  expect(cover.json<{ coverage: { from: string } }>().coverage.from).toBe(`${next}-01`);
  await generator.generateMonthlyInvoices(next);
  expect(await invoiceOf(s)).toMatchObject({ period: next, total: 600_000n });
});
