import type { EventPayloads, RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, invoices, outboxEvents, seed } from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { asc, eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { EventHandlers } from '../outbox/index.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let groupId = '';
let otherGroupId = '';
const today = formatDateToYmd(new Date());
const period = today.slice(0, 7);
const prev = (() => {
  const [y, m] = period.split('-').map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
})();

const call = (method: 'GET' | 'POST', url: string, payload?: object, role: RoleCode = 'admin') =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: {
      authorization: `Bearer ${tokens.get(role) ?? ''}`,
      'idempotency-key': `ss-${process.pid}-${++key}`,
    },
  });
let key = 0;
/** Worker o'rniga: Q-95 birinchi oy hisobi (guruhga yozilganda). */
const deliver = async (enrollmentId: string) => {
  const rows = await db
    .select()
    .from(outboxEvents)
    .where(eq(outboxEvents.type, 'EnrollmentCreated'));
  const ev = rows.find(
    (r) => (r.payload as { enrollmentId: string }).enrollmentId === enrollmentId,
  );
  if (!ev) throw new Error('EnrollmentCreated yoʻq');
  await t.app.get(EventHandlers).dispatch({
    eventId: ev.id,
    type: 'EnrollmentCreated',
    payload: ev.payload as EventPayloads['EnrollmentCreated'],
    occurredAt: new Date().toISOString(),
  });
};
const idOf = async (url: string, body: object) =>
  (await call('POST', url, body)).json<{ id: string }>().id;
const student = async (name: string) => {
  const id = await idOf('students', { fullName: name });
  const enrollmentId = await idOf('enrollments', { studentId: id, groupId, startDate: today });
  return { id, enrollmentId };
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const course = await idOf('courses', {
    name: 'Setup kursi',
    defaultMonthlyPrice: '600000',
    lessonDurationMin: 90,
  });
  groupId = await idOf('groups', {
    courseId: course,
    name: 'S-1',
    maxStudents: 20,
    startDate: today,
  });
  otherGroupId = await idOf('groups', {
    courseId: course,
    name: 'S-2',
    maxStudents: 20,
    startDate: today,
  });
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-145 boshlangʻich holat (BR-3, BR-12)', () => {
  it('kelgan sana + oldingi qarz → ikki oy hisobi; toʻlov avval eski oyni yopadi; takror — 409', async () => {
    const s = await student('Setup Testov');
    expect((await call('GET', `billing/students/${s.id}/setup`)).json()).toEqual({
      done: false,
      period,
    });
    const res = await call('POST', `billing/students/${s.id}/setup`, {
      enrollments: [{ enrollmentId: s.enrollmentId, startDate: `${prev}-05` }],
      openingDebts: [{ enrollmentId: s.enrollmentId, period: prev, amount: '600000' }],
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ done: true, period });

    const rows = await db
      .select({ period: invoices.period, total: invoices.total })
      .from(invoices)
      .where(eq(invoices.studentId, s.id))
      .orderBy(asc(invoices.period));
    // Oy boshidan oldin kelgan — joriy oy toʻliq (BR-3 qoʻllanmaydi).
    expect(rows).toEqual([
      { period: prev, total: 600000n },
      { period, total: 600000n },
    ]);

    const preview = await call('GET', `billing/payments/preview?studentId=${s.id}&amount=600000`);
    expect(preview.json<{ parts: { period: string; closes: boolean }[] }>().parts).toEqual([
      { period: prev, amount: '600000', closes: true },
    ]);

    const again = await call('POST', `billing/students/${s.id}/setup`, {});
    expect(again.statusCode).toBe(409);
    expect(again.json<{ code: string }>().code).toBe('BILLING_ALREADY_SET');
  });

  it('Q-95 hisobi yozilgandan keyin ham sozlanadi (qayta hisob); toʻlovdan keyin — 409', async () => {
    const s = await student('Hisobli Testov');
    await deliver(s.enrollmentId);
    expect((await call('GET', `billing/students/${s.id}/setup`)).json()).toEqual({
      done: false,
      period,
    });
    const res = await call('POST', `billing/students/${s.id}/setup`, {
      enrollments: [{ enrollmentId: s.enrollmentId, startDate: `${prev}-20` }],
      openingDebts: [],
    });
    expect(res.json()).toEqual({ done: true, period });
    const [inv] = await db.select().from(invoices).where(eq(invoices.studentId, s.id));
    expect([inv?.period, inv?.total]).toEqual([period, 600000n]);

    const late = await student('Toʻlagan Testov');
    await deliver(late.enrollmentId);
    await call('POST', 'billing/payments', { studentId: late.id, amount: '1000', method: 'cash' });
    const blocked = await call('POST', `billing/students/${late.id}/setup`, {});
    expect(blocked.json<{ code: string }>().code).toBe('BILLING_ALREADY_SET');
    expect((await call('GET', `billing/students/${late.id}/setup`)).json()).toEqual({
      done: true,
      period,
    });
  });

  describe('T-527: toʻlov bekor qilingach sozlash qaytadi (BR-3, BR-16)', () => {
    afterEach(() => expectMoneyInvariants(db));
    const state = async (id: string) =>
      (await call('GET', `billing/students/${id}/setup`)).json<{ done: boolean }>().done;
    const setup = (s: { id: string; enrollmentId: string }, startDate: string) =>
      call('POST', `billing/students/${s.id}/setup`, {
        enrollments: [{ enrollmentId: s.enrollmentId, startDate }],
      });
    const pay = async (studentId: string, amount: string) =>
      (await call('POST', 'billing/payments', { studentId, amount, method: 'cash' })).json<{
        id: string;
      }>().id;
    const reverse = (id: string) =>
      call('POST', `billing/payments/${id}/reverse`, { reason: 'Sana xato' });
    const debt = async (id: string) =>
      (await call('GET', `billing/ledger/${id}/summary`)).json<{ totalDebt: string }>().totalDebt;

    it('BR-16: hamma toʻlov bekor qilinsa ochiladi, hisob qayta yoziladi; keyin yopiladi', async () => {
      const s = await student('Bekor Testov');
      await deliver(s.enrollmentId);
      const first = await pay(s.id, '1000');
      const second = await pay(s.id, '2000');
      expect(await state(s.id)).toBe(true);
      expect((await reverse(first)).statusCode).toBe(201);
      // Bittasi hali amalda — hisob tarixi bor
      expect(await state(s.id)).toBe(true);
      expect((await setup(s, `${period}-01`)).statusCode).toBe(409);
      expect((await reverse(second)).statusCode).toBe(201);
      expect(await state(s.id)).toBe(false);

      const res = await setup(s, `${prev}-20`);
      expect([res.statusCode, res.json()]).toEqual([200, { done: true, period }]);
      expect(await debt(s.id)).toBe('600000');
      expect((await setup(s, today)).statusCode).toBe(409);
      // Yangi toʻlov eski (bekor qilingan) taqsimotga aralashmaydi
      await pay(s.id, '600000');
      expect(await debt(s.id)).toBe('0');
    });

    it('BR-16: bir marta sozlangan, keyin toʻlov bekor qilingan — sana yana tuzatiladi', async () => {
      const s = await student('Qayta Sozlash');
      await deliver(s.enrollmentId);
      await setup(s, `${prev}-20`);
      await reverse(await pay(s.id, '600000'));
      expect(await state(s.id)).toBe(false);
      expect((await setup(s, `${prev}-25`)).statusCode).toBe(200);
      expect(await debt(s.id)).toBe('600000');
      expect(await state(s.id)).toBe(true);
    });

    it('BR-12: oldingi oy qarzi kiritilgan boʻlsa — ochilmaydi (qarz takrorlanmasin)', async () => {
      const s = await student('Eski Qarzli');
      await call('POST', `billing/students/${s.id}/setup`, {
        enrollments: [{ enrollmentId: s.enrollmentId, startDate: `${prev}-05` }],
        openingDebts: [{ enrollmentId: s.enrollmentId, period: prev, amount: '600000' }],
      });
      await reverse(await pay(s.id, '1200000'));
      expect(await state(s.id)).toBe(true);
      expect(await debt(s.id)).toBe('1200000');
    });

    it('BR-4: guruhi almashgan — ochilmaydi (koʻchgan oy ikki guruhda hisoblanmasin)', async () => {
      const s = await student('Koʻchgan Testov');
      await deliver(s.enrollmentId);
      const paid = await pay(s.id, '1000');
      const moved = await call('POST', `enrollments/${s.enrollmentId}/transfer`, {
        toGroupId: otherGroupId,
        date: addDays(today, 1),
      });
      expect(moved.statusCode).toBeLessThan(300);
      const before = await debt(s.id);
      expect((await reverse(paid)).statusCode).toBe(201);
      expect(await state(s.id)).toBe(true);
      expect((await setup(s, today)).statusCode).toBe(409);
      expect(BigInt(await debt(s.id))).toBe(BigInt(before) + 1000n);
    });

    it('BR-39: oldingi oyi kechirilgan (void) — ochilmaydi', async () => {
      const s = await student('Kechirilgan Testov');
      await deliver(s.enrollmentId);
      await db
        .insert(invoices)
        .values({ studentId: s.id, period: prev, dueDate: `${prev}-05`, status: 'void' });
      await reverse(await pay(s.id, '1000'));
      expect(await state(s.id)).toBe(true);
    });
  });

  it('kelajak sana, joriy oy qarzi yoki begona aʼzolik — rad', async () => {
    const a = await student('Rad Testov');
    const b = await student('Begona Testov');
    const post = (body: object) => call('POST', `billing/students/${a.id}/setup`, body);
    expect(
      (await post({ enrollments: [{ enrollmentId: a.enrollmentId, startDate: '2999-01-01' }] }))
        .statusCode,
    ).toBe(400);
    expect(
      (
        await post({
          openingDebts: [{ enrollmentId: a.enrollmentId, period, amount: '1000' }],
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (await post({ enrollments: [{ enrollmentId: b.enrollmentId, startDate: today }] }))
        .statusCode,
    ).toBe(404);
  });

  it('oldingi oy hisobi allaqachon bor — qarz jim tashlanmaydi: 409, hech narsa saqlanmaydi', async () => {
    const s = await student('Takror Qarz');
    await db.insert(invoices).values({
      studentId: s.id,
      period: prev,
      dueDate: `${prev}-10`,
      total: 100000n,
      status: 'open',
    });
    const res = await call('POST', `billing/students/${s.id}/setup`, {
      openingDebts: [{ enrollmentId: s.enrollmentId, period: prev, amount: '600000' }],
    });
    expect([res.statusCode, res.json<{ code: string }>().code]).toEqual([
      409,
      'OPENING_DEBT_PERIOD_EXISTS',
    ]);
    expect((await call('GET', `billing/students/${s.id}/setup`)).json()).toMatchObject({
      done: false,
    });
  });

  it('ruxsat: ustoz va ota-ona — 403', async () => {
    const s = await student('Ruxsat Testov');
    for (const role of ['teacher', 'guardian'] as const) {
      expect((await call('POST', `billing/students/${s.id}/setup`, {}, role)).statusCode).toBe(403);
      expect(
        (await call('GET', `billing/students/${s.id}/setup`, undefined, role)).statusCode,
      ).toBe(403);
    }
  });
});
