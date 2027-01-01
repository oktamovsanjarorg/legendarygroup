import type { EnrollmentDatesResult, EventPayloads, RoleCode } from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  createDb,
  type Database,
  enrollmentFreezes,
  enrollments,
  invoiceLines,
  invoices,
  ledgerEntries,
  lessons,
  outboxEvents,
  paymentAllocations,
  payments,
  seed,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, asc, eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { EventHandlers } from '../outbox/index.js';
import { BillingGeneratorService } from './billing-generator.service.js';

/** T-537: kelgan/ketgan sanani tuzatish — koʻrsatilgan summa saqlangani bilan aynan bir xil. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
const TODAY = '2026-12-20';
const [NOV, DEC] = ['2026-11', '2026-12'];
/** Oyda 10 dars: 8-dan 7 tasi, 15-dan 4 tasi, 22-dan 2 tasi qoladi (BR-3). */
const DAYS = ['01', '03', '06', '08', '10', '13', '17', '20', '22', '24'];
const g: Record<string, string> = {};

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
      'idempotency-key': `dc-${process.pid}-${++key}`,
    },
  });
const idOf = async (url: string, body: object) => {
  const res = await call('POST', url, body);
  expect(res.statusCode, res.body).toBeLessThan(300);
  return res.json<{ id: string }>().id;
};
const deliver = async (enrollmentId: string) => {
  const rows = await db
    .select()
    .from(outboxEvents)
    .where(eq(outboxEvents.type, 'EnrollmentCreated'));
  const ev = rows.find(
    (r) => (r.payload as { enrollmentId: string }).enrollmentId === enrollmentId,
  )!;
  await t.app.get(EventHandlers).dispatch({
    eventId: ev.id,
    type: 'EnrollmentCreated',
    payload: ev.payload as EventPayloads['EnrollmentCreated'],
    occurredAt: new Date().toISOString(),
  });
};
const enroll = async (studentId: string, groupId: string, startDate: string, extra = {}) => {
  const id = await idOf('enrollments', { studentId, groupId, startDate, ...extra });
  await deliver(id);
  return id;
};
const joined = async (name: string, start: string, groupId = g.a!, extra = {}) => {
  const id = await idOf('students', { fullName: name });
  return { id, first: await enroll(id, groupId, start, extra) };
};
const pay = (studentId: string, amount: string) =>
  idOf('billing/payments', { studentId, amount, method: 'cash' });
const generate = (period: string) =>
  t.app.get(BillingGeneratorService).generateMonthlyInvoices(period);

type Dates = { startDate: string; endDate: string | null };
const preview = async (id: string, dates: Dates) => {
  const res = await call('POST', `billing/enrollments/${id}/dates/preview`, dates);
  expect(res.statusCode, res.body).toBe(200);
  return res.json<EnrollmentDatesResult>();
};
const save = (id: string, dates: Dates, expected: { period: string; after: string }[]) =>
  call('POST', `billing/enrollments/${id}/dates`, {
    ...dates,
    expected: expected.map(({ period, after }) => ({ period, after })),
  });
/** Haqiqiy oqim: koʻrish → saqlash; ikkalasi va bazadagi hisob aynan bir xil boʻlishi shart. */
const correct = async (studentId: string, id: string, dates: Dates) => {
  const entries = await ledgerOf(studentId);
  const paid = await paymentsOf(studentId);
  const seen = await preview(id, dates);
  expect(await ledgerOf(studentId)).toEqual(entries); // koʻrish hech narsa yozmaydi
  const res = await save(id, dates, seen.months);
  expect(res.statusCode, res.body).toBe(200);
  expect(res.json()).toEqual(seen);
  for (const m of seen.months) expect(await total(studentId, m.period)).toBe(BigInt(m.after));
  // Eski yozuvlar oʻchmaydi va oʻzgarmaydi: farq — faqat yangi yozuv; toʻlov oʻsha-oʻsha
  expect((await ledgerOf(studentId)).slice(0, entries.length)).toEqual(entries);
  expect(await paymentsOf(studentId)).toEqual(paid);
  await expectMoneyInvariants(db);
  return seen;
};
const ledgerOf = (studentId: string) =>
  db
    .select()
    .from(ledgerEntries)
    .where(eq(ledgerEntries.studentId, studentId))
    .orderBy(asc(ledgerEntries.createdAt), asc(ledgerEntries.id));
const paymentsOf = (studentId: string) =>
  db.select().from(payments).where(eq(payments.studentId, studentId)).orderBy(payments.id);
const total = async (studentId: string, period = DEC) => {
  const [i] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.studentId, studentId), eq(invoices.period, period!)));
  return i && i.status !== 'void' ? i.total : 0n;
};
const lineOf = async (enrollmentId: string, period = DEC) =>
  (
    await db
      .select({ amount: invoiceLines.amount })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .where(and(eq(invoiceLines.enrollmentId, enrollmentId), eq(invoices.period, period!)))
  )[0]?.amount;
const row = async (id: string) =>
  (await db.select().from(enrollments).where(eq(enrollments.id, id)))[0]!;
/** Noyabrda kiritilgan muzlatish (yopilgan oyga endi API orqali yozilmaydi — BR-9). */
const freezeNov = (enrollmentId: string) =>
  db
    .insert(enrollmentFreezes)
    .values({ enrollmentId, fromDate: `${NOV}-01`, toDate: `${NOV}-14`, reason: 'Kasallik' });
const open = (startDate: string): Dates => ({ startDate, endDate: null });

beforeAll(async () => {
  t = await createRealTestApp();
  vi.spyOn(t.app.get<Clock>(CLOCK_TOKEN), 'today').mockReturnValue(TODAY);
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const courseId = await idOf('courses', {
    name: 'Sana kursi',
    defaultMonthlyPrice: '600000',
    lessonDurationMin: 80,
  });
  for (const [k, monthlyPrice] of [
    ['a', '600000'],
    ['b', '400000'],
    ['c', '500000'],
  ] as const) {
    const id = await idOf('groups', {
      courseId,
      name: `Sana-${k}`,
      maxStudents: 50,
      startDate: '2026-10-01',
      monthlyPrice,
    });
    const at = { groupId: id, startTime: '14:00', endTime: '15:20' };
    await db
      .insert(lessons)
      .values([NOV, DEC].flatMap((m) => DAYS.map((d) => ({ ...at, date: `${m}-${d}` }))));
    g[k] = id;
  }
});
afterEach(() => expectMoneyInvariants(db));
afterAll(async () => {
  vi.restoreAllMocks();
  await closeDb(db);
  await t.close();
});

describe('T-537: kelgan sana (BR-51, BR-3)', () => {
  it('oy oʻrtasi → oy boshi: summa koʻrsatiladi, farq yangi yozuv, audit — kim, eski va yangi', async () => {
    const s = await joined('Sana Birinchi', `${DEC}-22`);
    expect(await total(s.id)).toBe(120_000n);
    const seen = await correct(s.id, s.first, open(`${DEC}-01`));
    expect(seen).toEqual({
      months: [{ period: DEC, before: '120000', after: '600000' }],
      debt: { before: '120000', after: '600000' },
      advance: { before: '0', after: '0' },
      repriced: false,
    });
    expect((await ledgerOf(s.id)).map((l) => [l.entryType, l.amount])).toEqual([
      ['invoice', 120_000n],
      ['invoice', 480_000n],
    ]);
    const [a] = await db
      .select()
      .from(auditLogs)
      .where(
        and(eq(auditLogs.action, 'enrollment.dates_corrected'), eq(auditLogs.entityId, s.first)),
      );
    expect(a).toMatchObject({
      actorRole: 'director',
      before: { startDate: `${DEC}-22`, endDate: null },
      after: { startDate: `${DEC}-01`, endDate: null, months: seen.months },
    });
    expect(a?.actorId).toBeTruthy();
  });

  it('toʻlangan: kamaysa ortiqchasi avans, koʻpaysa qarz — toʻlov yozuvi oʻzgarmaydi', async () => {
    const s = await joined('Sana Toʻlagan', `${DEC}-01`);
    await pay(s.id, '600000');
    const less = await correct(s.id, s.first, open(`${DEC}-15`));
    expect(less.months).toEqual([{ period: DEC, before: '600000', after: '240000' }]);
    expect(less.debt.after).toBe('0');
    expect(less.advance).toEqual({ before: '0', after: '360000' });
    const more = await correct(s.id, s.first, open(`${DEC}-08`));
    expect(more.advance.after).toBe('180000');
    expect(more.debt.after).toBe('0');
    const p = await joined('Sana Qisman', `${DEC}-15`);
    await pay(p.id, '240000');
    expect((await correct(p.id, p.first, open(`${DEC}-01`))).debt).toEqual({
      before: '0',
      after: '360000',
    });
  });

  it('ikki toʻlov: oxirgisi boʻshaydi, birinchisi oʻz oyida qoladi (BR-12)', async () => {
    const s = await joined('Sana Ikki', `${DEC}-01`);
    const one = await pay(s.id, '200000');
    const two = await pay(s.id, '400000');
    await correct(s.id, s.first, open(`${DEC}-15`));
    const parts = await db
      .select({ id: paymentAllocations.paymentId, amount: paymentAllocations.amount })
      .from(paymentAllocations)
      .innerJoin(payments, eq(payments.id, paymentAllocations.paymentId))
      .where(eq(payments.studentId, s.id));
    expect(new Map(parts.map((p) => [p.id, p.amount]))).toEqual(
      new Map([
        [one, 200_000n],
        [two, 40_000n],
      ]),
    );
  });

  it('ikki marta tuzatish: asl sanaga qaytsa summa ham qaytadi; takror yuborish — yozuv yoʻq', async () => {
    const s = await joined('Sana Qaytgan', `${DEC}-15`);
    await correct(s.id, s.first, open(`${DEC}-01`));
    const back = await correct(s.id, s.first, open(`${DEC}-15`));
    expect(back.months).toEqual([{ period: DEC, before: '600000', after: '240000' }]);
    const entries = await ledgerOf(s.id);
    const again = await save(s.first, open(`${DEC}-15`), back.months);
    expect(again.statusCode, again.body).toBe(200);
    expect(await ledgerOf(s.id)).toEqual(entries);
  });

  it('oraliqdagi oʻzgarish: koʻrilgan summa eskirsa 409, hech narsa yozilmaydi', async () => {
    const s = await joined('Sana Eskirgan', `${DEC}-15`);
    const res = await save(s.first, open(`${DEC}-01`), [{ period: DEC, after: '599000' }]);
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ code: 'DATES_CHANGED' });
    expect((await save(s.first, open(`${DEC}-01`), [])).statusCode).toBe(409);
    expect(await total(s.id)).toBe(240_000n);
    expect((await row(s.first)).startDate).toBe(`${DEC}-15`);
  });

  it('BR-18 chegirma: yangi summa ham chegirma bilan', async () => {
    const id = await idOf('students', { fullName: 'Sana Chegirma' });
    const first = await idOf('enrollments', {
      studentId: id,
      groupId: g.a,
      startDate: `${DEC}-15`,
    });
    const d = await call('PATCH', `billing/enrollments/${first}/discount`, {
      percent: 10,
      reason: 'Aka-uka',
    });
    expect(d.statusCode, d.body).toBeLessThan(300);
    await deliver(first);
    const seen = await correct(id, first, open(`${DEC}-01`));
    expect(seen.months).toEqual([{ period: DEC, before: '216000', after: '540000' }]);
    expect(seen.repriced).toBe(false);
  });

  it('hisobdan keyin chegirma berilgan: hozirgisida qayta hisoblanadi va belgilanadi', async () => {
    const s = await joined('Sana Narx', `${DEC}-15`);
    await call('PATCH', `billing/enrollments/${s.first}/discount`, { percent: 10, reason: 'Aka' });
    const seen = await correct(s.id, s.first, open(`${DEC}-01`));
    expect(seen.months).toEqual([{ period: DEC, before: '240000', after: '540000' }]);
    expect(seen.repriced).toBe(true);
  });

  it('T-532: «Toʻliq oy» — shu oy ichida saqlanadi, boshqa oyga ergashmaydi', async () => {
    const s = await joined('Sana Toʻliq', `${DEC}-15`, g.a, { firstMonthFull: true });
    expect(await total(s.id)).toBe(600_000n);
    expect((await correct(s.id, s.first, open(`${DEC}-08`))).months).toEqual([]);
    expect((await row(s.first)).firstMonthFull).toBe(true);
    await correct(s.id, s.first, open(`${NOV}-15`));
    expect((await row(s.first)).firstMonthFull).toBe(false);
  });

  it('oldingi ochiq oyga tuzatilsa — oʻsha oy ham yoziladi, joriysi toʻliq', async () => {
    const s = await joined('Sana Noyabr', `${DEC}-15`);
    const seen = await correct(s.id, s.first, open(`${NOV}-15`));
    expect(seen.months).toEqual([
      { period: NOV, before: '0', after: '240000' },
      { period: DEC, before: '240000', after: '600000' },
    ]);
    const back = await correct(s.id, s.first, open(`${DEC}-15`));
    expect(back.months.map((m) => m.after)).toEqual(['0', '240000']);
  });

  it('ikki guruh: faqat tuzatilgan guruh qatori oʻzgaradi (BR-6)', async () => {
    const s = await joined('Sana IkkiGuruh', `${DEC}-15`);
    const second = await enroll(s.id, g.b!, `${DEC}-01`);
    const seen = await correct(s.id, s.first, open(`${DEC}-01`));
    expect(seen.months).toEqual([{ period: DEC, before: '640000', after: '1000000' }]);
    expect(await lineOf(second)).toBe(400_000n);
  });

  it('notoʻgʻri sana: kelajak, notanish aʼzolik, ochiqqa ketgan sana', async () => {
    const s = await joined('Sana Xato', `${DEC}-15`);
    const url = `billing/enrollments/${s.first}/dates/preview`;
    const future = await call('POST', url, open(`${DEC}-25`));
    expect(future.statusCode).toBe(400);
    expect(future.json()).toMatchObject({ code: 'START_IN_FUTURE' });
    const closing = { startDate: `${DEC}-15`, endDate: `${DEC}-18` };
    expect((await call('POST', url, closing)).statusCode).toBe(400);
    const none = 'billing/enrollments/01900000-0000-7000-8000-0000000000ff/dates/preview';
    expect((await call('POST', none, open(`${DEC}-01`))).statusCode).toBe(404);
  });
});

describe('T-537: ketgan sana (BR-51, BR-4)', () => {
  const leave = (id: string, endDate: string) =>
    idOf(`enrollments/${id}/end`, { endDate, reason: 'left', note: null });

  it('oldingi oyga tuzatilsa keyingi oy hisobi bekor, toʻlangan puli avans; qaytarilsa yana yoziladi', async () => {
    const s = await joined('Ketgan Birinchi', '2026-10-05');
    await generate(NOV!);
    await pay(s.id, '1200000');
    await leave(s.first, `${DEC}-10`);
    const start = '2026-10-05';
    const seen = await correct(s.id, s.first, { startDate: start, endDate: `${NOV}-25` });
    expect(seen.months).toEqual([{ period: DEC, before: '600000', after: '0' }]);
    expect(seen.advance.after).toBe('600000');
    const back = await correct(s.id, s.first, { startDate: start, endDate: `${DEC}-03` });
    // BR-4: chiqqan oy toʻliq
    expect(back.months).toEqual([{ period: DEC, before: '0', after: '600000' }]);
    expect([back.debt.after, back.advance.after]).toEqual(['0', '0']);
  });

  it('oy ichida siljisa — hisob oʻzgarmaydi; arxivdagiga kelajak sana yoʻq (Q-93)', async () => {
    const s = await joined('Ketgan Ikkinchi', `${DEC}-01`);
    expect(
      (await call('POST', `students/${s.id}/leave`, { endDate: `${DEC}-18` })).statusCode,
    ).toBeLessThan(300);
    const dates = { startDate: `${DEC}-01`, endDate: `${DEC}-10` };
    expect((await correct(s.id, s.first, dates)).months).toEqual([]);
    expect((await row(s.first)).endDate).toBe(`${DEC}-10`);
    const res = await call('POST', `billing/enrollments/${s.first}/dates/preview`, {
      ...dates,
      endDate: `${DEC}-28`,
    });
    expect(res.json()).toMatchObject({ code: 'STUDENT_ARCHIVED' });
    const wrong = await call('POST', `billing/enrollments/${s.first}/dates/preview`, {
      ...dates,
      endDate: `${NOV}-28`,
    });
    expect(wrong.json()).toMatchObject({ code: 'INVALID_DATE_RANGE' });
  });
});

describe('T-537: guruh almashgan, muzlatilgan', () => {
  const transfer = (id: string, date: string) =>
    idOf(`enrollments/${id}/transfer`, { toGroupId: g.b, date });

  it('almashgan kun ikki guruhda birga siljiydi; oy bir marta — eski guruhda (Q-103)', async () => {
    const s = await joined('Almashgan Testov', '2026-10-05');
    await generate(NOV!);
    const second = await transfer(s.first, `${DEC}-15`);
    expect((await correct(s.id, second, open(`${DEC}-08`))).months).toEqual([]);
    expect((await row(s.first)).endDate).toBe(`${DEC}-07`);

    // Noyabrda almashgan ekan: dekabr — yangi guruh narxida
    const earlier = await correct(s.id, second, open(`${NOV}-15`));
    expect(earlier.months).toEqual([{ period: DEC, before: '600000', after: '400000' }]);
    expect([await lineOf(s.first), await lineOf(second)]).toEqual([0n, 400_000n]);
    expect(await lineOf(s.first, NOV)).toBe(600_000n);

    // Eski guruhning ketgan kuni orqali qaytarish — ayni natija
    const back = await correct(s.id, s.first, {
      startDate: '2026-10-05',
      endDate: `${DEC}-14`,
    });
    expect(back.months).toEqual([{ period: DEC, before: '400000', after: '600000' }]);
    expect((await row(second)).startDate).toBe(`${DEC}-15`);
    const res = await call(
      'POST',
      `billing/enrollments/${second}/dates/preview`,
      open('2026-10-05'),
    );
    expect(res.json()).toMatchObject({ code: 'TRANSFER_DATE_RANGE' });
  });

  it('BR-9 muzlatish krediti yangi oynaga moslanadi va qaytadi', async () => {
    const j = await idOf('students', { fullName: 'Muzlagan Testov' });
    const e = await idOf('enrollments', { studentId: j, groupId: g.c, startDate: `${NOV}-01` });
    await freezeNov(e);
    await generate(NOV!);
    await generate(DEC!);
    // Noyabr 10 darsdan 6 tasi muzlatilgan: dekabrdan 300 000 kredit
    expect(await total(j)).toBe(200_000n);
    const seen = await correct(j, e, open(`${NOV}-15`));
    expect(seen.months).toEqual([
      { period: NOV, before: '500000', after: '200000' },
      { period: DEC, before: '200000', after: '500000' },
    ]);
    const back = await correct(j, e, open(`${NOV}-01`));
    expect(back.months.map((m) => m.after)).toEqual(['500000', '200000']);
  });
});

describe('T-539: ikki guruh — kredit ikki marta berilmaydi (BR-5, BR-9, BR-51)', () => {
  it('ketgan sana keyingi oyga surilsa — boshqa guruhga oʻtgan kredit takrorlanmaydi', async () => {
    const s = await idOf('students', { fullName: 'Kredit Testov' });
    const at = { studentId: s, startDate: `${NOV}-01` };
    const a = await idOf('enrollments', { ...at, groupId: g.a });
    const b = await idOf('enrollments', { ...at, groupId: g.b });
    await freezeNov(a);
    await generate(NOV!);
    await idOf(`enrollments/${a}/end`, { endDate: `${NOV}-25`, reason: 'left', note: null });
    await generate(DEC!);
    // A tugagan — krediti (360 000) dekabrda B qatoriga oʻtgan: 400 000 → 40 000
    expect([await lineOf(a), await lineOf(b)]).toEqual([undefined, 40_000n]);
    const move = async (from: string, endDate: string) => {
      await correct(s, a, { startDate: `${NOV}-${from}`, endDate });
      return [await lineOf(a), await lineOf(b)];
    };
    expect(await move('01', `${DEC}-10`)).toEqual([600_000n, 40_000n]);
    expect(await move('01', `${NOV}-25`)).toEqual([0n, 40_000n]);
    // Kelgan sana ham u yoq-bu yoqqa tuzatilsa — kredit baribir bitta
    expect(await move('01', `${DEC}-10`)).toEqual([600_000n, 40_000n]);
    expect(await move('15', `${DEC}-10`)).toEqual([600_000n, 40_000n]);
    expect(await move('01', `${DEC}-10`)).toEqual([600_000n, 40_000n]);
  });
});

describe('T-537: ruxsat va yopilgan oy', () => {
  it('forbidden: ustoz, oʻquvchi, ota-ona — 403; administrator — mumkin', async () => {
    const s = await joined('Ruxsat Testov', `${DEC}-15`);
    const url = `billing/enrollments/${s.first}/dates`;
    const body = open(`${DEC}-08`);
    for (const role of ['teacher', 'student', 'guardian'] as const) {
      expect((await call('POST', `${url}/preview`, body, role)).statusCode).toBe(403);
      expect((await call('POST', url, { ...body, expected: [] }, role)).statusCode).toBe(403);
    }
    const seen = await call('POST', `${url}/preview`, body, 'admin');
    expect(seen.statusCode, seen.body).toBe(200);
    const { months } = seen.json<EnrollmentDatesResult>();
    const expected = months.map(({ period, after }) => ({ period, after }));
    expect((await call('POST', url, { ...body, expected }, 'admin')).statusCode).toBe(200);
  });

  it('BR-39: yangi sana yopilgan oyga tushsa toʻxtaydi; yopilgan oy hisobi tegilmaydi', async () => {
    const s = await joined('Yopilgan Testov', `${NOV}-03`);
    await generate(NOV!);
    await pay(s.id, '100000');
    const plan = (await call('GET', `billing/debt-write-off/preview?throughPeriod=${NOV}`)).json<{
      total: string;
    }>();
    const closed = await call('POST', 'billing/debt-write-off', {
      throughPeriod: NOV,
      expectedTotal: plan.total,
      reason: 'Sinov',
    });
    expect(closed.statusCode, closed.body).toBeLessThan(300);
    const nov = await total(s.id, NOV);
    const res = await call(
      'POST',
      `billing/enrollments/${s.first}/dates/preview`,
      open(`${NOV}-10`),
    );
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ code: 'DATE_IN_CLOSED_MONTH', details: { period: NOV } });
    // Dekabrga tuzatish mumkin: noyabr oʻsha-oʻsha, dekabr — qolgan darslar
    const seen = await correct(s.id, s.first, open(`${DEC}-15`));
    expect(seen.months.map((m) => [m.period, m.after])).toEqual([[DEC, '240000']]);
    expect(await total(s.id, NOV)).toBe(nov);
  });
});
