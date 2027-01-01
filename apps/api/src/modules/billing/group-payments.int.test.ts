import type {
  DebtorListResponse,
  GroupPaymentRow,
  GroupPaymentsResponse,
  RoleCode,
} from '@lg/contracts';
import { closeDb, createDb, type Database, seed } from '@lg/db';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';

/** T-225: guruh + oy — kim toʻlagan, kim qarzdor; «Toʻladi» summasi (BR-12). */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let groupId = '';
const ids: Record<string, string> = {};

const call = (method: 'GET' | 'POST', url: string, role: RoleCode, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: {
      authorization: `Bearer ${tokens.get(role)!}`,
      ...(method === 'POST' && url === 'billing/payments'
        ? { 'idempotency-key': crypto.randomUUID() }
        : {}),
    },
  });
const list = (period: string, role: RoleCode = 'admin') =>
  call('GET', `billing/group-payments?groupId=${groupId}&period=${period}`, role);
const row = (r: GroupPaymentsResponse, name: string): GroupPaymentRow =>
  r.rows.find((x) => x.fullName === name)!;
const debtorDays = async (name: string): Promise<number | undefined> =>
  (await call('GET', 'billing/debtors', 'admin'))
    .json<DebtorListResponse>()
    .items.find((x) => x.name === name)?.overdueDays;

/** Sanalar 2026-yil oxiriga bogʻlangan — «bugun» muzlatiladi, aks holda yangi oy/yilda yiqiladi. */
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T10:00:00+05:00') });

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const id = async (url: string, body: object) =>
    (await call('POST', url, 'admin', body)).json<{ id: string }>().id;
  const courseId = await id('courses', {
    name: 'Matematika',
    defaultMonthlyPrice: '400000',
    lessonDurationMin: 60,
  });
  groupId = await id('groups', {
    courseId,
    name: 'MAT-1',
    maxStudents: 10,
    startDate: '2026-10-01',
    monthlyPrice: '400000',
  });
  for (const name of ['Aziz Toʻlagan', 'Bek Qisman', 'Vali Qarzdor']) {
    ids[name] = await id('students', { fullName: name });
    await call('POST', 'enrollments', 'admin', {
      studentId: ids[name],
      groupId,
      startDate: '2026-10-01',
    });
  }
  await call('POST', 'billing/invoices/generate', 'director', { period: '2026-10' });
  await call('POST', 'billing/invoices/generate', 'director', { period: '2026-11' });
  const pay = (name: string, amount: string) =>
    call('POST', 'billing/payments', 'admin', { studentId: ids[name], amount, method: 'cash' });
  await pay('Aziz Toʻlagan', '800000');
  await pay('Bek Qisman', '600000');
});

afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('GET billing/group-payments (T-225)', () => {
  it('oy holati: toʻlagan / qisman / qarzdor; toClose — shu oygacha barcha qoldiq', async () => {
    const res = await list('2026-11');
    expect(res.statusCode).toBe(200);
    const r = res.json<GroupPaymentsResponse>();
    expect(r.group.name).toBe('MAT-1');
    expect(row(r, 'Aziz Toʻlagan')).toMatchObject({ status: 'paid', due: '400000', toClose: '0' });
    expect(row(r, 'Bek Qisman')).toMatchObject({
      status: 'partial',
      paid: '200000',
      toClose: '200000',
    });
    // Oktyabr ham toʻlanmagan: noyabrni yopish uchun 800 000 (BR-12 — avval eski oy)
    expect(row(r, 'Vali Qarzdor')).toMatchObject({
      status: 'unpaid',
      toClose: '800000',
      olderDebt: '400000',
      debtPeriods: ['2026-10', '2026-11'],
    });
    expect(row(r, 'Bek Qisman')).toMatchObject({ olderDebt: '0', debtPeriods: ['2026-11'] });
    // BR-40: «30-noyabrgacha» — puldan; qarzi borda muddat koʻrsatilmaydi
    expect(row(r, 'Aziz Toʻlagan').paidUntil).toBe('2026-11-30');
    expect(row(r, 'Bek Qisman').paidUntil).toBeNull();
    expect(row(r, 'Vali Qarzdor').paidUntil).toBeNull();
    // BR-20: eng eski ochiq hisob muddatidan — «Qarzdorlar»dagi kun bilan bir xil
    expect(row(r, 'Aziz Toʻlagan').overdueDays).toBe(0);
    const overdue = await debtorDays('Vali Qarzdor');
    expect(overdue).toBeGreaterThan(0);
    expect(row(r, 'Vali Qarzdor').overdueDays).toBe(overdue);
    expect(row(r, 'Aziz Toʻlagan').debtPeriods).toEqual([]);
    expect(r.totals).toEqual({
      paidCount: 1,
      billedCount: 3,
      debtorCount: 2,
      collected: '600000',
    });
  });

  it('oktyabr: Bek toʻliq toʻlagan (FIFO), Vali — qarzdor', async () => {
    const r = (await list('2026-10')).json<GroupPaymentsResponse>();
    expect(row(r, 'Bek Qisman').status).toBe('paid');
    expect(row(r, 'Vali Qarzdor')).toMatchObject({ status: 'unpaid', toClose: '400000' });
    expect(row(r, 'Vali Qarzdor').debtPeriods).toEqual(['2026-10']); // keyingi oy aralashmaydi
  });

  it('T-240: hisobsiz oyda oldindan toʻlagan — avansi koʻrinadi, boshqalarda 0', async () => {
    const early = await call('POST', 'students', 'admin', { fullName: 'Erta Toʻlagan' });
    const studentId = early.json<{ id: string }>().id;
    // Event (worker) ishlamaydi — hisob yozilmagan, toʻlov toʻliq avansga tushadi
    await call('POST', 'enrollments', 'admin', { studentId, groupId, startDate: '2026-10-01' });
    const paid = await call('POST', 'billing/payments', 'admin', {
      studentId,
      amount: '400000',
      method: 'cash',
    });
    expect(paid.statusCode).toBe(201);
    const r = (await list('2026-12')).json<GroupPaymentsResponse>();
    expect(row(r, 'Erta Toʻlagan')).toMatchObject({ status: 'none', advance: '400000' });
    expect(row(r, 'Vali Qarzdor').advance).toBe('0');
  });

  it('hisob yozilmagan oy → none', async () => {
    const r = (await list('2026-12')).json<GroupPaymentsResponse>();
    expect(r.rows.every((x) => x.status === 'none')).toBe(true);
    expect(r.totals.billedCount).toBe(0);
  });

  it('BR-16: bekor qilingan toʻlov «toʻlangan» sanalmaydi — unpaid va toʻliq summa', async () => {
    const before = (await list('2026-11')).json<GroupPaymentsResponse>();
    const pay = await call('POST', 'billing/payments', 'admin', {
      studentId: ids['Vali Qarzdor'],
      amount: '800000',
      method: 'cash',
    });
    expect(pay.statusCode).toBe(201);
    const paid = (await list('2026-11')).json<GroupPaymentsResponse>();
    expect(row(paid, 'Vali Qarzdor')).toMatchObject({ status: 'paid', toClose: '0' });

    const id = pay.json<{ id: string }>().id;
    // Toʻlov sanasini baza yozadi (haqiqiy kun), soat esa muzlatilgan: bekor qilish — direktor nomidan.
    const storno = await call('POST', `billing/payments/${id}/reverse`, 'director', {
      reason: 'Xato oʻquvchiga yozilgan',
    });
    expect(storno.statusCode).toBe(201);
    const after = (await list('2026-11')).json<GroupPaymentsResponse>();
    expect(row(after, 'Vali Qarzdor')).toMatchObject({
      status: 'unpaid',
      paid: '0',
      toClose: '800000',
      olderDebt: '400000',
      debtPeriods: ['2026-10', '2026-11'],
    });
    expect(after.totals).toEqual(before.totals);
  });

  it('forbidden: ustoz, ota-ona — 403; notoʻgʻri oy — 400; yoʻq guruh — 404', async () => {
    expect((await list('2026-11', 'teacher')).statusCode).toBe(403);
    expect((await list('2026-11', 'guardian')).statusCode).toBe(403);
    expect((await list('2026-13')).statusCode).toBe(400);
    const missing = await call(
      'GET',
      `billing/group-payments?groupId=${crypto.randomUUID()}&period=2026-11`,
      'admin',
    );
    expect(missing.statusCode).toBe(404);
  });
});
