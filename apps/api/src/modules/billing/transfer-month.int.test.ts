import type { EventPayloads, RoleCode } from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  createDb,
  type Database,
  enrollments,
  invoiceLines,
  invoices,
  ledgerEntries,
  lessons,
  outboxEvents,
  seed,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, asc, eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { dispatchEvents } from '../../test/dispatch-event.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { EventHandlers } from '../outbox/index.js';
import { BillingGeneratorService } from './billing-generator.service.js';

/** T-531 (BR-4, Q-103): oy oʻrtasida guruh almashgan — oy bir marta, faqat eski guruhda. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
const TODAY = '2026-12-20';
const [OLD, DEC, JAN] = ['2026-10-05', '2026-12', '2027-01'];
/** Oyda 10 dars: 8-dan 7 tasi, 15-dan 4 tasi qoladi (BR-3). */
const LESSON_DAYS = ['01', '03', '06', '08', '10', '13', '17', '20', '22', '24'];
const g: Record<'a' | 'b' | 'c' | 'd' | 'e', string> = { a: '', b: '', c: '', d: '', e: '' };

let key = 0;
const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    ...(payload ? { payload } : {}),
    headers: {
      authorization: `Bearer ${tokens.get('director') ?? ''}`,
      'idempotency-key': `tm-${process.pid}-${++key}`,
    },
  });
const idOf = async (url: string, body: object) => {
  const res = await call('POST', url, body);
  expect(res.statusCode, res.body).toBeLessThan(300);
  return res.json<{ id: string }>().id;
};
const enroll = (studentId: string, groupId: string, startDate: string) =>
  idOf('enrollments', { studentId, groupId, startDate });
const transfer = (enrollmentId: string, toGroupId: string, date: string) =>
  idOf(`enrollments/${enrollmentId}/transfer`, { toGroupId, date });
const setup = (studentId: string, enrollmentsInput: object[] = [], openingDebts: object[] = []) =>
  call('POST', `billing/students/${studentId}/setup`, {
    enrollments: enrollmentsInput,
    openingDebts,
  });
const isDone = async (id: string) =>
  (await call('GET', `billing/students/${id}/setup`)).json<{ done: boolean }>().done;
const debt = async (id: string) =>
  (await call('GET', `billing/ledger/${id}/summary`)).json<{ totalDebt: string }>().totalDebt;
const pay = (studentId: string, amount: string) =>
  idOf('billing/payments', { studentId, amount, method: 'cash' });
const generate = (period: string) =>
  t.app.get(BillingGeneratorService).generateMonthlyInvoices(period);

/** Worker oʻrniga: birinchi oy hisobi (Q-95). */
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
const joined = async (name: string, start: string, groupId = g.a) => {
  const id = await idOf('students', { fullName: name });
  const first = await enroll(id, groupId, start);
  await deliver(first);
  return { id, first };
};
/** Oy qatorlari: [aʼzolik, summa] — yozilgan tartibda. */
const linesOf = async (studentId: string, period = DEC) =>
  (
    await db
      .select({ enrollmentId: invoiceLines.enrollmentId, amount: invoiceLines.amount })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .where(and(eq(invoices.studentId, studentId), eq(invoices.period, period)))
      .orderBy(asc(invoiceLines.createdAt))
  ).map((l) => [l.enrollmentId, l.amount]);
const startOf = async (id: string) =>
  (await db.select().from(enrollments).where(eq(enrollments.id, id)))[0]?.startDate;

const setStatus = async (groupId: string, status: string) => {
  const res = await call('POST', `groups/${groupId}/status`, { status });
  expect(res.statusCode, res.body).toBeLessThan(300);
};

let courseId = '';
const newGroup = async (name: string, monthlyPrice: string) => {
  const groupId = await idOf('groups', {
    courseId,
    name: `K-${name}`,
    maxStudents: 50,
    startDate: '2026-10-01',
    monthlyPrice,
  });
  const at = { groupId, startTime: '14:00', endTime: '15:20' };
  await db.insert(lessons).values(LESSON_DAYS.map((d) => ({ ...at, date: `${DEC}-${d}` })));
  return groupId;
};
const newPausedPair = async (name: string) => {
  const pair = {
    from: await newGroup(`${name}1`, '600000'),
    to: await newGroup(`${name}2`, '400000'),
  };
  for (const id of Object.values(pair)) {
    await setStatus(id, 'active');
    await setStatus(id, 'paused');
  }
  return pair;
};

beforeAll(async () => {
  t = await createRealTestApp();
  vi.spyOn(t.app.get<Clock>(CLOCK_TOKEN), 'today').mockReturnValue(TODAY);
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  courseId = await idOf('courses', {
    name: 'Koʻchirish kursi',
    defaultMonthlyPrice: '600000',
    lessonDurationMin: 80,
  });
  for (const [k, price] of [
    ['a', '600000'],
    ['b', '400000'],
    ['c', '500000'],
    ['d', '500000'],
    ['e', '500000'],
  ] as const)
    g[k] = await newGroup(k, price);
});
afterEach(() => expectMoneyInvariants(db));
afterAll(async () => {
  vi.restoreAllMocks();
  await closeDb(db);
  await t.close();
});

describe('T-531: toʻlov holati koʻchgan oyni ikki marta hisoblamaydi (BR-4, Q-103)', () => {
  it('toʻlamagan, oy oʻrtasida koʻchgan: oy faqat eski guruhda, keyingi oy — yangisida', async () => {
    const s = await joined('Koʻchgan Testov', OLD);
    const second = await transfer(s.first, g.b, `${DEC}-15`);
    const res = await setup(s.id, [{ enrollmentId: second, startDate: `${DEC}-15` }]);
    expect(res.statusCode, res.body).toBe(200);
    expect(await linesOf(s.id)).toEqual([[s.first, 600_000n]]);
    expect(await debt(s.id)).toBe('600000');

    await generate(DEC);
    await generate(JAN);
    expect(await linesOf(s.id)).toEqual([[s.first, 600_000n]]);
    expect(await linesOf(s.id, JAN)).toEqual([[second, 400_000n]]);
  });

  it('BR-3: dekabrda kelib dekabrda koʻchgan (noyabr yopiq) — eski guruhda kelgan kundan', async () => {
    await db.insert(auditLogs).values({
      action: 'billing.debt.write_off',
      entity: 'invoice_period',
      after: { throughPeriod: '2026-11' },
    });
    const s = await joined('Dekabrda Kelgan', `${DEC}-08`);
    await transfer(s.first, g.b, `${DEC}-15`);
    expect((await setup(s.id)).statusCode).toBe(200);
    expect(await linesOf(s.id)).toEqual([[s.first, 420_000n]]);
    expect(await debt(s.id)).toBe('420000');
  });

  it('kelgan sana tuzatilsa — birinchi guruhga yoziladi, koʻchish kuni oʻzgarmaydi', async () => {
    const s = await joined('Sanasi Xato', `${DEC}-08`);
    const second = await transfer(s.first, g.b, `${DEC}-15`);
    const res = await setup(
      s.id,
      [{ enrollmentId: second, startDate: '2026-11-05' }],
      [{ enrollmentId: second, period: '2026-11', amount: '300000' }],
    );
    expect(res.statusCode, res.body).toBe(200);
    expect([await startOf(s.first), await startOf(second)]).toEqual(['2026-11-05', `${DEC}-15`]);
    await generate(DEC);
    expect(await linesOf(s.id)).toEqual([[s.first, 600_000n]]);
    expect(await debt(s.id)).toBe('900000');
  });

  it('koʻchish kuni tuzatilsa — eski guruh sanasi va toʻliq oyi oʻzgarmaydi', async () => {
    for (const day of ['13', '18']) {
      const s = await joined(`Koʻchish Kuni ${day}`, OLD);
      const second = await transfer(s.first, g.b, `${DEC}-15`);
      const res = await setup(s.id, [{ enrollmentId: second, startDate: `${DEC}-${day}` }]);
      expect(res.statusCode, res.body).toBe(200);
      expect([await startOf(s.first), await startOf(second)]).toEqual([OLD, `${DEC}-${day}`]);
      await generate(DEC);
      expect(await linesOf(s.id)).toEqual([[s.first, 600_000n]]);
    }
  });

  it('koʻchirish keyingi oyga rejalangan — sozlash uni surmaydi, oʻsha oy ham bitta', async () => {
    const s = await joined('Rejalangan Testov', OLD);
    const second = await transfer(s.first, g.b, `${JAN}-10`);
    // Shaklda kelajak sana saqlanmaydi: xodim yangi guruhga ham haqiqiy kelgan kunni yozadi
    const res = await setup(s.id, [
      { enrollmentId: s.first, startDate: OLD },
      { enrollmentId: second, startDate: `${DEC}-01` },
    ]);
    expect(res.statusCode, res.body).toBe(200);
    expect([await startOf(s.first), await startOf(second)]).toEqual([OLD, `${JAN}-10`]);
    await generate(JAN);
    for (const period of [DEC, JAN])
      expect(await linesOf(s.id, period)).toEqual([[s.first, 600_000n]]);
  });

  it('BR-3: oʻtgan oyda koʻchgan, yangi guruhga shu oyda kelgan — kelgan kundan', async () => {
    const id = await idOf('students', { fullName: 'Tanaffusli Testov' });
    const second = await transfer(await enroll(id, g.a, OLD), g.b, '2026-11-15');
    const res = await setup(id, [{ enrollmentId: second, startDate: `${DEC}-08` }]);
    expect(res.statusCode, res.body).toBe(200);
    expect(await linesOf(id)).toEqual([[second, 280_000n]]);
  });

  it('koʻchirish 1-sanadan deb kech kiritilgan: oy eski guruhda yozilgan — qoʻshilmaydi', async () => {
    const s = await joined('Kech Kiritilgan', OLD);
    await transfer(s.first, g.b, `${DEC}-01`);
    expect((await setup(s.id)).statusCode).toBe(200);
    expect(await linesOf(s.id)).toEqual([[s.first, 600_000n]]);
  });

  it('bir oyda ikki marta koʻchgan — baribir bitta hisob', async () => {
    const s = await joined('Ikki Marta', OLD);
    const second = await transfer(s.first, g.b, `${DEC}-10`);
    await transfer(second, g.c, `${DEC}-17`);
    expect((await setup(s.id)).statusCode).toBe(200);
    expect(await linesOf(s.id)).toEqual([[s.first, 600_000n]]);
  });

  it('eski guruh hisobi hali yozilmagan — bir marta yoziladi, kechikkan event takrorlamaydi', async () => {
    const id = await idOf('students', { fullName: 'Hisobi Kechikkan' });
    const first = await enroll(id, g.a, OLD);
    await transfer(first, g.b, `${DEC}-15`);
    expect((await setup(id)).statusCode).toBe(200);
    await deliver(first);
    expect(await linesOf(id)).toEqual([[first, 600_000n]]);
  });

  it('BR-6: ikki guruhda oʻqiydi, biri almashgan — ikkinchisi oʻz qatorida qoladi', async () => {
    const s = await joined('Ikki Guruhli', OLD);
    const other = await enroll(s.id, g.c, OLD);
    await deliver(other);
    await transfer(s.first, g.b, `${DEC}-15`);
    expect((await setup(s.id)).statusCode).toBe(200);
    expect(await linesOf(s.id)).toEqual([
      [s.first, 600_000n],
      [other, 500_000n],
    ]);
  });

  it('BR-6: koʻchgan kuni alohida yangi guruhga ham yozilgan — u koʻchirish emas, hisoblanadi', async () => {
    const s = await joined('Qoʻshimcha Guruh', OLD);
    await transfer(s.first, g.b, `${DEC}-15`);
    const extra = await enroll(s.id, g.c, `${DEC}-15`);
    expect((await setup(s.id)).statusCode).toBe(200);
    await deliver(extra);
    expect(await linesOf(s.id)).toEqual([
      [s.first, 600_000n],
      [extra, 200_000n],
    ]);
  });
});

describe('T-531: toʻlovi bor oʻquvchi (BR-12, BR-16)', () => {
  it.each([
    ['toʻliq', '600000', '0'],
    ['qisman', '250000', '350000'],
  ])('%s toʻlangan — sozlash yopiq, oy bitta', async (_, amount, left) => {
    const s = await joined(`Toʻlagan ${amount}`, OLD);
    await pay(s.id, amount);
    const second = await transfer(s.first, g.b, `${DEC}-15`);
    const res = await setup(s.id, [{ enrollmentId: second, startDate: `${DEC}-15` }]);
    expect(res.statusCode).toBe(409);
    expect(await linesOf(s.id)).toEqual([[s.first, 600_000n]]);
    expect(await debt(s.id)).toBe(left);
  });

  it('toʻlov bekor qilingan — koʻchishdan oldin ham, keyin ham oy bitta', async () => {
    for (const when of ['before', 'after'] as const) {
      const s = await joined(`Bekor ${when}`, OLD);
      const paid = await pay(s.id, '600000');
      const reverse = () => call('POST', `billing/payments/${paid}/reverse`, { reason: 'Xato' });
      if (when === 'before') expect((await reverse()).statusCode).toBe(201);
      await transfer(s.first, g.b, `${DEC}-15`);
      if (when === 'after') expect((await reverse()).statusCode).toBe(201);
      expect(await isDone(s.id)).toBe(true);
      expect((await setup(s.id)).statusCode).toBe(409);
      expect(await linesOf(s.id)).toEqual([[s.first, 600_000n]]);
      expect(await debt(s.id)).toBe('600000');
    }
  });

  it('Q-102: koʻchgan guruhi shu oy toʻxtab, davom etsa — toʻlagan oyi yana yozilmaydi', async () => {
    const s = await joined('Davom Etgan', OLD);
    await pay(s.id, '600000');
    const native = await joined('Shu Guruhniki', OLD, g.d);
    await setStatus(g.d, 'active');
    await setStatus(g.d, 'paused');
    await transfer(s.first, g.d, `${DEC}-15`);
    const late = await idOf('students', { fullName: 'Toʻxtaganda Kelgan' });
    const fresh = await enroll(late, g.d, `${DEC}-15`);
    await deliver(fresh);
    expect(await linesOf(late)).toEqual([]);
    await setStatus(g.d, 'active');
    await dispatchEvents(t, db, 'GroupResumed');
    expect(await linesOf(s.id)).toEqual([[s.first, 600_000n]]);
    expect(await debt(s.id)).toBe('0');
    // Koʻchirilmaganlar avvalgidek: bori — oʻsha, hisobi yoʻgʻi — qolgan kunlarga
    expect(await linesOf(native.id)).toEqual([[native.first, 500_000n]]);
    expect((await linesOf(late)).map(([id]) => id)).toEqual([fresh]);
  });

  it('Q-102: eski guruhi toʻxtatilgan, oy u yerda yozilmagan — yangi guruhda hisoblanadi', async () => {
    await setStatus(g.e, 'active');
    await setStatus(g.e, 'paused');
    const s = await joined('Toʻxtagandan Koʻchgan', `${DEC}-02`, g.e);
    const second = await transfer(s.first, g.b, `${DEC}-15`);
    expect((await setup(s.id)).statusCode).toBe(200);
    expect(await linesOf(s.id)).toEqual([[second, 160_000n]]);
  });

  it('Q-102: ikkala guruh toʻxtagan, avval eskisi davom etgan — oy yangisida, bir marta', async () => {
    const p = await newPausedPair('x');
    const s = await joined('Ikkisi Toʻxtagan', OLD, p.from);
    const second = await transfer(s.first, p.to, `${DEC}-15`);
    for (const id of [p.from, p.to]) {
      await setStatus(id, 'active');
      await dispatchEvents(t, db, 'GroupResumed');
    }
    // Davom etgan kundan (20-dekabr): 12/31 kun
    expect(await linesOf(s.id)).toEqual([[second, 154_000n]]);
    expect((await setup(s.id)).statusCode).toBe(200);
    await generate(DEC);
    expect((await linesOf(s.id)).map(([id]) => id)).toEqual([second]);
  });

  it('Q-102: avval yangisi davom etgan — eskisi keyin davom etsa ham qoʻshilmaydi', async () => {
    const p = await newPausedPair('y');
    const s = await joined('Yangisi Oldin', OLD, p.from);
    const second = await transfer(s.first, p.to, `${DEC}-15`);
    for (const id of [p.to, p.from]) {
      await setStatus(id, 'active');
      await dispatchEvents(t, db, 'GroupResumed');
    }
    await generate(DEC);
    expect((await setup(s.id)).statusCode).toBe(200);
    expect((await linesOf(s.id)).map(([id]) => id)).toEqual([second]);
  });

  it('BR-8: eski guruhning oʻtgan oy jarimasi oy hisobi emas — davom etgan guruh hisoblanadi', async () => {
    const p = await newPausedPair('z');
    const s = await joined('Jarimali Testov', OLD, g.c);
    const old = await enroll(s.id, p.from, OLD);
    const second = await transfer(old, p.to, '2026-11-20');
    const [inv] = await db.select().from(invoices).where(eq(invoices.studentId, s.id));
    const amount = 50_000n;
    const [line] = await db
      .insert(invoiceLines)
      .values({
        invoiceId: inv!.id,
        enrollmentId: old,
        kind: 'penalty',
        amount,
        description: 'Jarima',
      })
      .returning();
    await db
      .update(invoices)
      .set({ total: inv!.total + amount })
      .where(eq(invoices.id, inv!.id));
    await db.insert(ledgerEntries).values({
      studentId: s.id,
      entryType: 'penalty',
      amount,
      refTable: 'invoice_lines',
      refId: line!.id,
      occurredAt: new Date(),
    });
    await setStatus(p.to, 'active');
    await dispatchEvents(t, db, 'GroupResumed');
    expect(await linesOf(s.id)).toEqual([
      [s.first, 500_000n],
      [old, amount],
      [second, 154_000n],
    ]);
  });
});
