import type {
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
  groups,
  invoices,
  lessons,
  seed,
  students,
} from '@lg/db';
import { addDaysYmd, addMonthsClamped, formatDateToYmd, monthEndYmd } from '@lg/domain';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { BillingGeneratorService } from './billing-generator.service.js';

/** T-529: oldindan toʻlanadigan oylar narxi — keyin yoziladigan hisobning oʻzi (BR-3, Q-102, Q-103). */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
const g: Record<'a' | 'b' | 'paused', string> = { a: '', b: '', paused: '' };
const shift = (n: number) =>
  addMonthsClamped(`${formatDateToYmd(new Date()).slice(0, 7)}-01`, n).slice(0, 7);
const [old, cur, next, after] = [shift(-4), shift(0), shift(1), shift(2)];

let key = 0;
const call = async <T>(method: 'GET' | 'POST', url: string, payload?: object): Promise<T> => {
  const res = await t.app.inject({
    method,
    url: `/api/${url}`,
    ...(payload ? { payload } : {}),
    headers: {
      authorization: `Bearer ${tokens.get('director') ?? ''}`,
      'idempotency-key': `fm-${process.pid}-${++key}`,
    },
  });
  expect(res.statusCode, res.body).toBeLessThan(300);
  return res.json<T>();
};
const pay = (studentId: string, amount: string) =>
  call<PaymentDetail>('POST', 'billing/payments', { studentId, amount, method: 'cash' });
const coverage = async (id: string) =>
  (await call<PaymentPreview>('GET', `billing/payments/preview?studentId=${id}&amount=0`)).coverage;
const months = async (id: string) =>
  (await coverage(id)).months.map((m) => [m.period, m.from, m.left]);
const paidMonths = async (id: string) =>
  (await call<StudentLedgerSummary>('GET', `billing/ledger/${id}/summary`)).paidMonths;

type Enrollment = Omit<typeof enrollments.$inferInsert, 'studentId'>;
const student = async (fullName: string, rows: Enrollment[]) => {
  const [s] = await db
    .insert(students)
    .values({ fullName, searchName: fullName.toLowerCase(), birthDate: '2012-01-01' })
    .returning({ id: students.id });
  await db.insert(enrollments).values(rows.map((r) => ({ ...r, studentId: s!.id })));
  return s!.id;
};
const generate = (period: string) =>
  t.app.get(BillingGeneratorService).generateMonthlyInvoices(period);

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const course = await call<{ id: string }>('POST', 'courses', {
    name: 'Matematika',
    defaultMonthlyPrice: '600000',
    lessonDurationMin: 80,
  });
  for (const [k, price] of [
    ['a', '600000'],
    ['b', '500000'],
    ['paused', '900000'],
  ] as const) {
    const row = { courseId: course.id, name: `MAT-${k}`, maxStudents: 50, startDate: `${old}-01` };
    g[k] = (await call<{ id: string }>('POST', 'groups', { ...row, monthlyPrice: price })).id;
  }
  await db.update(groups).set({ status: 'paused' }).where(eq(groups.id, g.paused));
  // `b` guruhining keyingi oyida 10 dars: 16-sanadan boshlab 4 tasi qoladi
  await db.insert(lessons).values(
    [1, 3, 6, 8, 10, 13, 17, 20, 22, 24].map((d) => ({
      groupId: g.b,
      date: addDaysYmd(`${next}-01`, d - 1),
      startTime: '14:00',
      endTime: '15:20',
    })),
  );
});

afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('Oldindan toʻlanadigan oylar (T-529)', () => {
  it('BR-3/Q-102/Q-103: tugmadagi narx keyingi oy yoziladigan hisobga teng', async () => {
    const from = `${old}-01`;
    const [mid, eve] = [`${next}-16`, `${next}-15`];
    const cases: [string, string | null, Enrollment[]][] = [
      ['Oddiy', '600000', [{ groupId: g.a, startDate: from }]],
      ['Chegirmali', '540000', [{ groupId: g.a, startDate: from, discountPercent: 10 }]],
      ['Oʻrtada boshlaydi', '200000', [{ groupId: g.b, startDate: mid }]],
      [
        'Ikkinchi guruh',
        '800000',
        [
          { groupId: g.a, startDate: from },
          { groupId: g.b, startDate: mid },
        ],
      ],
      [
        'Koʻchadi',
        '600000',
        [
          { groupId: g.a, startDate: from, endDate: eve, endReason: 'transferred' },
          { groupId: g.b, startDate: mid },
        ],
      ],
      [
        'Chiqqan',
        null,
        [{ groupId: g.a, startDate: from, endDate: monthEndYmd(cur), endReason: 'left' }],
      ],
      ['Toʻxtatilgan', null, [{ groupId: g.paused, startDate: from }]],
    ];
    const ids: string[] = [];
    for (const [name, , rows] of cases) ids.push(await student(name, rows));
    await generate(cur);
    const shown = await Promise.all(
      ids.map(async (id) => (await coverage(id)).months.find((m) => m.period === next)?.left),
    );
    await generate(next);
    for (const [i, [name, want]] of cases.entries()) {
      const [inv] = await db
        .select({ total: invoices.total })
        .from(invoices)
        .where(and(eq(invoices.studentId, ids[i]!), eq(invoices.period, next)));
      expect([name, shown[i] ?? null], name).toEqual([name, want]);
      expect(inv?.total.toString() ?? null, name).toBe(want);
    }
  });

  it('Q-103: shu oyda koʻchgan, qarzi bor — keyingi oy faqat yangi guruh narxida', async () => {
    const id = await student('Koʻchgan', [
      { groupId: g.a, startDate: `${old}-01`, endDate: `${cur}-15`, endReason: 'transferred' },
      { groupId: g.b, startDate: `${cur}-16` },
    ]);
    await generate(cur);
    expect((await months(id)).slice(0, 2)).toEqual([
      [cur, `${cur}-01`, '600000'],
      [next, `${next}-01`, '500000'],
    ]);
    expect((await pay(id, '1100000')).coversUntil).toBe(monthEndYmd(next));
    expect(await paidMonths(id)).toMatchObject({ from: cur, to: next });
  });

  it('BR-40: oʻquvchi guruhdan chiqqan — faqat qarz oy, keyingi oy taklif qilinmaydi', async () => {
    const id = await student('Ketgan', [
      { groupId: g.a, startDate: `${old}-01`, endDate: `${cur}-20`, endReason: 'left' },
    ]);
    await generate(cur);
    expect(await months(id)).toEqual([[cur, `${cur}-01`, '600000']]);
    expect((await pay(id, '1200000')).coversUntil).toBe(monthEndYmd(cur));
    expect(await paidMonths(id)).toMatchObject({ from: cur, to: cur });
  });

  it('BR-40: qaytgan oʻquvchi — oʻtgan oydan emas, shu oydan; keyinroq kelsa — oʻsha oydan', async () => {
    const id = await student('Qaytgan', [
      { groupId: g.a, startDate: `${old}-01`, endDate: monthEndYmd(old), endReason: 'left' },
      { groupId: g.a, startDate: `${after}-01` },
    ]);
    await db
      .insert(invoices)
      .values({ studentId: id, period: old, dueDate: `${old}-10`, total: 0n, status: 'void' });
    expect((await months(id))[0]).toEqual([after, `${after}-01`, '600000']);
    const p = await pay(id, '600000');
    expect([p.coversFrom, p.coversUntil]).toEqual([`${after}-01`, monthEndYmd(after)]);
    // Orada toʻlanmagan oylar yoʻq, lekin joriy oy toʻlangan ham emas
    expect(await paidMonths(id)).toBeNull();
  });

  it('BR-16: hisobsiz oʻquvchining avansi bekor qilingan — keyingi toʻlov shu oydan', async () => {
    const id = await student('Qaytarilgan', [{ groupId: g.a, startDate: `${old}-01` }]);
    const p = await pay(id, '600000');
    expect(await paidMonths(id)).toMatchObject({ from: cur, to: cur, paymentId: p.id });
    await call('POST', `billing/payments/${p.id}/reverse`, { reason: 'Xato kiritildi' });
    expect(await paidMonths(id)).toBeNull();
    expect((await pay(id, '600000')).coversFrom).toBe(`${cur}-01`);
  });

  it('BR-3: darslari hali rejalanmagan oy oʻrtasida keladi — ulushi nomaʼlum, oy taklif qilinmaydi', async () => {
    const far = shift(3);
    const id = await student('Uzoqda Boshlaydi', [
      { groupId: g.a, startDate: `${old}-01` },
      { groupId: g.b, startDate: `${far}-16` },
    ]);
    expect((await months(id)).map(([period]) => period)).toEqual([cur, next, after]);
    const only = await student('Faqat Uzoqda', [{ groupId: g.b, startDate: `${far}-16` }]);
    expect(await months(only)).toEqual([]);
    expect((await pay(only, '500000')).coversUntil).toBeNull();
  });

  it('FR-PAY-9: qaytarilgan avans chekda oy sifatida koʻrinmaydi, keyingi toʻlovniki toʻgʻri', async () => {
    const id = await student('Qaytarma', [{ groupId: g.a, startDate: `${old}-01` }]);
    const periods = async (p: PaymentDetail) =>
      (await call<PublicReceipt>('GET', `billing/receipts/${p.receiptNumber}`)).periods;
    const first = await pay(id, '600000');
    expect(await periods(first)).toEqual([cur]);
    const refund = { studentId: id, amount: '600000', method: 'cash', reason: 'Qaytarildi' };
    await call('POST', 'billing/payments/refund', refund);
    expect(await periods(first)).toEqual([]);
    expect(await paidMonths(id)).toBeNull();
    const second = await pay(id, '600000');
    expect(await periods(second)).toEqual([cur]);
    expect(await paidMonths(id)).toMatchObject({ from: cur, to: cur, paymentId: second.id });
  });
});
