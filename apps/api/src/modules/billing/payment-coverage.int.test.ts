import type { PaymentDetail, PaymentPreview, RoleCode } from '@lg/contracts';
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
import { addDaysYmd, addMonthsClamped, formatDateToYmd } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let groupId = '';
const today = formatDateToYmd(new Date());

let key = 0;
const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    ...(payload ? { payload } : {}),
    headers: {
      authorization: `Bearer ${tokens.get('admin') ?? ''}`,
      'idempotency-key': `cov-${process.pid}-${++key}`,
    },
  });
const preview = async (studentId: string, amount: string) =>
  (
    await call('GET', `billing/payments/preview?studentId=${studentId}&amount=${amount}`)
  ).json<PaymentPreview>().coverage;
const pay = (studentId: string, amount: string, extra: object = {}) =>
  call('POST', 'billing/payments', { studentId, amount, method: 'cash', ...extra });

const newStudent = async (name: string, discountPercent: number | null = null) => {
  const [s] = await db
    .insert(students)
    .values({ fullName: name, searchName: name.toLowerCase(), birthDate: '2012-01-01' })
    .returning({ id: students.id });
  await db
    .insert(enrollments)
    .values({ studentId: s!.id, groupId, startDate: '2026-01-01', discountPercent });
  return s!.id;
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const course = await call('POST', 'courses', {
    name: 'Matematika',
    defaultMonthlyPrice: '400000',
    lessonDurationMin: 80,
  });
  const group = await call('POST', 'groups', {
    courseId: course.json<{ id: string }>().id,
    name: 'MAT-1',
    maxStudents: 12,
    startDate: '2026-01-01',
    monthlyPrice: '400000',
  });
  groupId = group.json<{ id: string }>().id;
});

afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('Toʻlov qaysi muddat uchun (T-195, BR-40)', () => {
  it('BR-40: hisob yoʻq — bugundan; oylik narx — bir oy; chegirma hisobga olinadi', async () => {
    const id = await newStudent('Hisobsiz Oʻquvchi');
    expect(await preview(id, '400000')).toEqual({
      from: today,
      until: addDaysYmd(addMonthsClamped(today, 1), -1),
      paidUntil: null,
      monthlyPrice: '400000',
      fit: null,
    });
    const disc = await newStudent('Chegirmali Oʻquvchi', 25);
    expect((await preview(disc, '300000')).monthlyPrice).toBe('300000');
  });

  it('BR-40: ochiq qarz — eng eski qarz oyi boshidan', async () => {
    const id = await newStudent('Qarzdor Oʻquvchi');
    const [inv] = await db
      .insert(invoices)
      .values({ studentId: id, period: '2026-11', dueDate: '2026-11-10', total: 400_000n })
      .returning({ id: invoices.id });
    const [line] = await db
      .insert(invoiceLines)
      .values({ invoiceId: inv!.id, kind: 'tuition', amount: 400_000n, description: 'Oylik' })
      .returning({ id: invoiceLines.id });
    await db.insert(ledgerEntries).values({
      studentId: id,
      entryType: 'invoice',
      amount: 400_000n,
      refTable: 'invoice_lines',
      refId: line!.id,
    });
    const c = await preview(id, '800000');
    expect(c.from).toBe('2026-11-01');
    expect(c.until).toBe('2026-12-31');
  });

  it('BR-40/BR-3: oy oʻrtasida kelgan — kelgan kundan, proporsional summa oy oxirigacha', async () => {
    const id = await newStudent('Oʻrtada Kelgan');
    const [enr] = await db
      .update(enrollments)
      .set({ startDate: '2026-11-16' })
      .where(eq(enrollments.studentId, id))
      .returning({ id: enrollments.id });
    const [inv] = await db
      .insert(invoices)
      .values({ studentId: id, period: '2026-11', dueDate: '2026-11-16', total: 200_000n })
      .returning({ id: invoices.id });
    const [line] = await db
      .insert(invoiceLines)
      .values({
        invoiceId: inv!.id,
        enrollmentId: enr!.id,
        kind: 'tuition',
        amount: 200_000n,
        description: 'Oylik',
      })
      .returning({ id: invoiceLines.id });
    await db.insert(ledgerEntries).values({
      studentId: id,
      entryType: 'invoice',
      amount: 200_000n,
      refTable: 'invoice_lines',
      refId: line!.id,
    });
    expect(await preview(id, '200000')).toMatchObject({ from: '2026-11-16', until: '2026-11-30' });
    expect((await preview(id, '600000')).until).toBe('2026-12-31');
  });

  it('BR-40: taklif saqlanadi; keyingi toʻlov oxirgi toʻlangan kundan keyin boshlanadi', async () => {
    const id = await newStudent('Ketma-ket Oʻquvchi');
    const first = await pay(id, '400000');
    expect(first.statusCode).toBe(201);
    const p1 = first.json<PaymentDetail>();
    expect(p1.coversFrom).toBe(today);
    expect(p1.coversUntil).toBe(addDaysYmd(addMonthsClamped(today, 1), -1));
    const next = await preview(id, '400000');
    expect(next.paidUntil).toBe(p1.coversUntil);
    expect(next.from).toBe(addMonthsClamped(today, 1));
  });

  it('BR-40: xodim tuzatgan muddat saqlanadi va roʻyxatda koʻrinadi', async () => {
    const id = await newStudent('Tuzatilgan Oʻquvchi');
    const res = await pay(id, '400000', { coversFrom: '2027-01-01', coversUntil: '2027-01-31' });
    expect(res.statusCode).toBe(201);
    const list = (await call('GET', `billing/payments?studentId=${id}`)).json<PaymentDetail[]>();
    expect(list[0]).toMatchObject({ coversFrom: '2027-01-01', coversUntil: '2027-01-31' });
    const [row] = await db.select().from(payments).where(eq(payments.studentId, id));
    expect(row?.coversUntil).toBe('2027-01-31');
  });

  it('BR-40: notoʻgʻri oraliq yoki faqat bittasi — 400', async () => {
    const id = await newStudent('Xato Oraliq');
    expect(
      (await pay(id, '400000', { coversFrom: '2027-02-01', coversUntil: '2027-01-31' })).statusCode,
    ).toBe(400);
    expect((await pay(id, '400000', { coversFrom: '2027-02-01' })).statusCode).toBe(400);
    expect(await db.select().from(payments).where(eq(payments.studentId, id))).toEqual([]);
  });

  it('BR-40/T-527: bir oylik pulga bir yil — 400, hech narsa yozilmaydi; toʻgʻrilansa saqlanadi', async () => {
    const id = await newStudent('Yil Xato');
    const year = { coversFrom: '2027-01-01', coversUntil: '2027-12-31' };
    const res = await pay(id, '400000', year);
    expect([res.statusCode, res.json<{ code: string }>().code]).toEqual([400, 'COVERAGE_TOO_LONG']);
    expect(await db.select().from(payments).where(eq(payments.studentId, id))).toEqual([]);
    expect(await db.select().from(ledgerEntries).where(eq(ledgerEntries.studentId, id))).toEqual(
      [],
    );
    const q = new URLSearchParams({ studentId: id, amount: '400000', ...year });
    const p = (await call('GET', `billing/payments/preview?${q}`)).json<PaymentPreview>();
    expect(p.coverage.fit).toEqual({ verdict: 'impossible', enoughUntil: '2027-01-31' });
    const ok = await pay(id, '400000', { ...year, coversUntil: '2027-01-31' });
    expect(ok.statusCode).toBe(201);
  });

  it('BR-40/T-527: bir necha oyga oldindan toʻlash buzilmaydi (3 va 12 oy)', async () => {
    const id = await newStudent('Oldindan Toʻlovchi');
    const three = { coversFrom: '2027-01-01', coversUntil: '2027-03-31' };
    expect((await pay(id, '1200000', three)).statusCode).toBe(201);
    const year = { coversFrom: '2027-04-01', coversUntil: '2028-03-31' };
    expect((await pay(id, '4800000', year)).statusCode).toBe(201);
  });

  it('BR-40/T-527: preview — muddat bittasi boʻlsa yoki teskari boʻlsa 400', async () => {
    const id = await newStudent('Preview Oraliq');
    const get = (extra: string) =>
      call('GET', `billing/payments/preview?studentId=${id}&amount=400000&${extra}`);
    expect((await get('coversFrom=2027-01-01')).statusCode).toBe(400);
    expect((await get('coversFrom=2027-02-01&coversUntil=2027-01-01')).statusCode).toBe(400);
  });
});
