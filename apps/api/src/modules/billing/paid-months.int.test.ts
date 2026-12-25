import type {
  DebtWriteOffPreview,
  PaymentDetail,
  PaymentPreview,
  PublicReceipt,
  RoleCode,
  StudentLedgerSummary,
} from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  enrollments,
  invoiceLines,
  invoices,
  ledgerEntries,
  payments,
  seed,
  students,
} from '@lg/db';
import { addMonthsClamped, formatDateToYmd, monthEndYmd } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { BillingGeneratorService } from './billing-generator.service.js';

/** T-529: oy tugmalari va «Dekabr toʻlangan» — hisob holatidan (BR-12, BR-16, BR-39, BR-40). */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let groupId = '';
const PRICE = 600_000n;
const shift = (n: number) =>
  addMonthsClamped(`${formatDateToYmd(new Date()).slice(0, 7)}-01`, n).slice(0, 7);
const [prev, cur, next, after] = [shift(-1), shift(0), shift(1), shift(2)];

let key = 0;
const call = (method: 'GET' | 'POST', url: string, payload?: object, role: RoleCode = 'director') =>
  t.app.inject({
    method,
    url: `/api/billing/${url}`,
    ...(payload ? { payload } : {}),
    headers: {
      authorization: `Bearer ${tokens.get(role) ?? ''}`,
      'idempotency-key': `pm-${process.pid}-${++key}`,
    },
  });

const bill = async (studentId: string, period: string, amount = PRICE) => {
  const [inv] = await db
    .insert(invoices)
    .values({ studentId, period, dueDate: `${period}-28`, total: amount, status: 'open' })
    .returning({ id: invoices.id });
  const [line] = await db
    .insert(invoiceLines)
    .values({ invoiceId: inv!.id, kind: 'tuition', amount, description: 'Oylik toʻlov' })
    .returning({ id: invoiceLines.id });
  const refId = line!.id;
  await db
    .insert(ledgerEntries)
    .values({ studentId, entryType: 'invoice', amount, refTable: 'invoice_lines', refId });
};
const student = async (fullName: string, periods: readonly string[]) => {
  const [s] = await db
    .insert(students)
    .values({ fullName, searchName: fullName.toLowerCase(), birthDate: '2012-01-01' })
    .returning({ id: students.id });
  await db.insert(enrollments).values({ studentId: s!.id, groupId, startDate: `${prev}-01` });
  for (const p of periods) await bill(s!.id, p);
  return s!.id;
};
const pay = async (studentId: string, amount: bigint) => {
  const body = { studentId, amount: amount.toString(), method: 'cash' };
  const res = await call('POST', 'payments', body);
  expect(res.statusCode, res.body).toBe(201);
  return res.json<PaymentDetail>();
};
const storno = async (id: string) =>
  expect((await call('POST', `payments/${id}/reverse`, { reason: 'Sana xato' })).statusCode).toBe(
    201,
  );
const covers = (p: PaymentDetail) => [p.coversFrom, p.coversUntil];
const coverage = async (studentId: string, amount = 0n) =>
  (
    await call('GET', `payments/preview?studentId=${studentId}&amount=${amount}`)
  ).json<PaymentPreview>().coverage;
const paidMonths = async (studentId: string) =>
  (await call('GET', `ledger/${studentId}/summary`)).json<StudentLedgerSummary>().paidMonths;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const post = async (url: string, payload: object) => {
    const headers = { authorization: `Bearer ${tokens.get('director') ?? ''}` };
    const res = await t.app.inject({ method: 'POST', url: `/api/${url}`, payload, headers });
    return res.json<{ id: string }>().id;
  };
  const courseId = await post('courses', {
    name: 'Matematika',
    defaultMonthlyPrice: PRICE.toString(),
    lessonDurationMin: 80,
  });
  groupId = await post('groups', {
    courseId,
    name: 'MAT-1',
    maxStudents: 50,
    startDate: `${prev}-01`,
    monthlyPrice: PRICE.toString(),
  });
});

afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('Oy tugmalari va chekdagi muddat (T-529)', () => {
  it('BR-12/BR-40: ikki oylik qarz — avval eski oy; tugma summasi va chek bir xil', async () => {
    const id = await student('Ikki Oy', [prev, cur]);
    const { months } = await coverage(id);
    expect(months.slice(0, 3).map((m) => [m.period, m.billed, m.toClose])).toEqual([
      [prev, true, '600000'],
      [cur, true, '1200000'],
      [next, false, '1800000'],
    ]);
    expect(covers(await pay(id, PRICE))).toEqual([`${prev}-01`, monthEndYmd(prev)]);
    expect(await paidMonths(id)).toMatchObject({ status: 'paid', from: prev, to: prev });
    expect(covers(await pay(id, PRICE))).toEqual([`${cur}-01`, monthEndYmd(cur)]);
    expect(await paidMonths(id)).toMatchObject({ from: cur, to: cur, until: monthEndYmd(cur) });
  });

  it('BR-40: yozuvda keyingi oy tursa ham (prod, 2026-12) holat va keyingi chek hisobdan', async () => {
    const id = await student('Xato Yozuv', [cur]);
    const wrong = await pay(id, PRICE);
    await db.execute(`ALTER TABLE payments DISABLE TRIGGER USER`);
    await db
      .update(payments)
      .set({ coversFrom: `${next}-01`, coversUntil: monthEndYmd(next) })
      .where(eq(payments.id, wrong.id));
    await db.execute(`ALTER TABLE payments ENABLE TRIGGER USER`);
    expect(await paidMonths(id)).toMatchObject({ from: cur, to: cur, paymentId: wrong.id });
    expect((await coverage(id)).paidUntil).toBe(monthEndYmd(cur));
    expect(covers(await pay(id, PRICE))).toEqual([`${next}-01`, monthEndYmd(next)]);
  });

  it('BR-40: qisman toʻlov — «qisman», qolgani toʻlansa «toʻlangan»; oxirgi chek ochiladi', async () => {
    const id = await student('Qisman', [cur]);
    const first = await pay(id, 200_000n);
    expect(first.coversFrom).toBe(`${cur}-01`);
    expect(first.coversUntil! < monthEndYmd(cur)).toBe(true);
    expect(await paidMonths(id)).toMatchObject({
      status: 'partial',
      paid: '200000',
      billed: '600000',
      receiptNumber: first.receiptNumber,
    });
    expect((await coverage(id)).months[0]).toMatchObject({ period: cur, left: '400000' });
    const second = await pay(id, 400_000n);
    expect(second.coversUntil).toBe(monthEndYmd(cur));
    expect(await paidMonths(id)).toMatchObject({
      status: 'paid',
      receiptNumber: second.receiptNumber,
    });
  });

  it('BR-40: oldindan toʻlov — keyingi oylar bilan; hisob yozilgach ham oʻzgarmaydi', async () => {
    const id = await student('Oldindan', [cur]);
    const p = await pay(id, PRICE * 3n);
    expect(covers(p)).toEqual([`${cur}-01`, monthEndYmd(after)]);
    const want = { from: cur, to: after, until: monthEndYmd(after), paymentId: p.id };
    expect(await paidMonths(id)).toMatchObject(want);
    expect((await coverage(id)).months[0]?.period).toBe(shift(3));
    // Chekda oldindan toʻlangan oylar ham; hisob yozilgach roʻyxat oʻzgarmaydi
    const later = await pay(id, PRICE);
    const periods = async (x: PaymentDetail) =>
      (await call('GET', `receipts/${x.receiptNumber}`)).json<PublicReceipt>().periods;
    expect(await periods(p)).toEqual([cur, next, after]);
    expect(await periods(later)).toEqual([shift(3)]);
    await t.app.get(BillingGeneratorService).generateMonthlyInvoices(next);
    expect(await periods(p)).toEqual([cur, next, after]);
    expect(await periods(later)).toEqual([shift(3)]);
    expect((await coverage(id)).months[0]?.period).toBe(shift(4));
  });

  it('BR-16: bekor qilingan toʻlov — «toʻlangan» yoʻqoladi, oy yana tanlanadi, chekda oy yoʻq', async () => {
    const id = await student('Bekor', [cur]);
    const p = await pay(id, PRICE);
    const receipt = async () =>
      (await call('GET', `receipts/${p.receiptNumber}`)).json<PublicReceipt>().periods;
    expect(await receipt()).toEqual([cur]);
    await storno(p.id);
    expect(await paidMonths(id)).toBeNull();
    expect(await receipt()).toEqual([]);
    expect((await coverage(id)).months[0]).toMatchObject({ period: cur, billed: true });
    expect(covers(await pay(id, PRICE))).toEqual([`${cur}-01`, monthEndYmd(cur)]);
  });

  it('RBAC: ustoz — 403; begona ota-ona — 404', async () => {
    const id = await student('Begona', [cur]);
    const get = async (role: RoleCode) =>
      (await call('GET', `ledger/${id}/summary`, undefined, role)).statusCode;
    expect([await get('teacher'), await get('guardian')]).toEqual([403, 404]);
  });
});

it('BR-39: hisob shu oydan boshlangan — kechirilgan oy «toʻlangan» emas, tanlovda ham yoʻq', async () => {
  const id = await student('Noldan', [prev, cur]);
  const url = `debt-write-off/preview?throughPeriod=${prev}`;
  const { total } = (await call('GET', url)).json<DebtWriteOffPreview>();
  const body = { throughPeriod: prev, reason: 'Noldan', expectedTotal: total };
  expect((await call('POST', 'debt-write-off', body)).statusCode).toBe(201);
  expect(await paidMonths(id)).toBeNull();
  expect((await coverage(id)).months[0]).toMatchObject({ period: cur, toClose: '600000' });
  expect(covers(await pay(id, PRICE))).toEqual([`${cur}-01`, monthEndYmd(cur)]);
  expect(await paidMonths(id)).toMatchObject({ status: 'paid', from: cur });
});
