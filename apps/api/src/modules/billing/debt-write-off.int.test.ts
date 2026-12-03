import type { DebtWriteOffPreview, DebtWriteOffResult, RoleCode } from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  createDb,
  type Database,
  invoiceLines,
  invoices,
  ledgerEntries,
  paymentAllocations,
  payments,
  seed,
  students,
} from '@lg/db';
import { formatDateToYmd } from '@lg/domain';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;

const shift = (period: string, months: number): string => {
  const [y, m] = period.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + months, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
const cur = formatDateToYmd(new Date()).slice(0, 7);
const prev = shift(cur, -1);
const prev2 = shift(cur, -2);

let key = 0;
const call = (method: 'GET' | 'POST', url: string, role: RoleCode, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    ...(payload ? { payload } : {}),
    headers: {
      authorization: `Bearer ${tokens.get(role) ?? ''}`,
      'idempotency-key': `wo-${process.pid}-${++key}`,
    },
  });
const preview = (period: string, role: RoleCode = 'director') =>
  call('GET', `billing/debt-write-off/preview?throughPeriod=${period}`, role);
const writeOff = (body: object, role: RoleCode = 'director') =>
  call('POST', 'billing/debt-write-off', role, body);

const newStudent = async (fullName: string): Promise<string> => {
  const [s] = await db
    .insert(students)
    .values({ fullName, searchName: fullName.toLowerCase(), birthDate: '2012-01-01' })
    .returning({ id: students.id });
  return s!.id;
};

/** Hisob + bitta qator + ledger `invoice` (generator bilan bir xil shakl). */
const invoice = async (studentId: string, period: string, amount: bigint) => {
  const [inv] = await db
    .insert(invoices)
    .values({ studentId, period, dueDate: `${period}-10`, total: amount, status: 'open' })
    .returning({ id: invoices.id });
  const [line] = await db
    .insert(invoiceLines)
    .values({ invoiceId: inv!.id, kind: 'tuition', amount, description: 'Oylik toʻlov' })
    .returning({ id: invoiceLines.id });
  await db.insert(ledgerEntries).values({
    studentId,
    entryType: 'invoice',
    amount,
    refTable: 'invoice_lines',
    refId: line!.id,
  });
  return { invoiceId: inv!.id, lineId: line!.id };
};

/** Qatorga to'lov (taqsimot + ledger), holat "qisman to'langan". */
const pay = async (studentId: string, lineId: string, invoiceId: string, amount: bigint) => {
  const [p] = await db
    .insert(payments)
    .values({ studentId, amount, method: 'cash' })
    .returning({ id: payments.id });
  await db.insert(paymentAllocations).values({ paymentId: p!.id, invoiceLineId: lineId, amount });
  await db.insert(ledgerEntries).values({
    studentId,
    entryType: 'payment',
    amount: -amount,
    refTable: 'payments',
    refId: p!.id,
  });
  await db.update(invoices).set({ status: 'partially_paid' }).where(eq(invoices.id, invoiceId));
};

const balanceOf = async (studentId: string): Promise<bigint> => {
  const [r] = await db
    .select({ b: sql<string>`coalesce(sum(${ledgerEntries.amount}), 0)::text` })
    .from(ledgerEntries)
    .where(eq(ledgerEntries.studentId, studentId));
  return BigInt(r?.b ?? '0');
};

let aId = '';
let bId = '';
let aOld = { invoiceId: '', lineId: '' };
let aPart = { invoiceId: '', lineId: '' };
let bCur = { invoiceId: '', lineId: '' };

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);

  aId = await newStudent('Aliyev Qarzdor');
  aOld = await invoice(aId, prev2, 500_000n);
  aPart = await invoice(aId, prev, 500_000n);
  await pay(aId, aPart.lineId, aPart.invoiceId, 200_000n);
  bId = await newStudent('Boboyev Joriy');
  bCur = await invoice(bId, cur, 400_000n);
});

afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('Qarzni hisobdan chiqarish (T-193, BR-39)', () => {
  it('forbidden: Admin, Ustoz, Ota-ona — 403 (debt.write_off faqat Director)', async () => {
    for (const role of ['admin', 'teacher', 'guardian'] as const) {
      expect((await preview(prev, role)).statusCode).toBe(403);
      const res = await writeOff(
        { throughPeriod: prev, reason: 'Sinov', expectedTotal: '0' },
        role,
      );
      expect(res.statusCode).toBe(403);
    }
    expect(await balanceOf(aId)).toBe(800_000n);
  });

  it('BR-39: kelajak oy — 400, notoʻgʻri format — 400', async () => {
    const res = await preview(shift(cur, 1));
    expect(res.statusCode).toBe(400);
    expect(res.json<{ code: string }>().code).toBe('WRITE_OFF_FUTURE_PERIOD');
    expect((await preview('2026-13')).statusCode).toBe(400);
  });

  it('BR-39: koʻrib chiqish — tanlangan oygacha qoldiq, joriy oy kirmaydi', async () => {
    const res = await preview(prev);
    expect(res.statusCode).toBe(200);
    const body = res.json<DebtWriteOffPreview>();
    expect(body.total).toBe('800000');
    expect(body.studentCount).toBe(1);
    expect(body.periods).toEqual([
      { period: prev2, studentCount: 1, amount: '500000' },
      { period: prev, studentCount: 1, amount: '300000' },
    ]);
    expect(body.students).toEqual([
      { studentId: aId, fullName: 'Aliyev Qarzdor', amount: '800000' },
    ]);
  });

  it('BR-39: koʻrib chiqishdan keyin summa oʻzgargan — 409, hech narsa yozilmaydi', async () => {
    const res = await writeOff({ throughPeriod: prev, reason: 'Noldan', expectedTotal: '700000' });
    expect(res.statusCode).toBe(409);
    expect(res.json<{ code: string }>().code).toBe('WRITE_OFF_CHANGED');
    expect(await balanceOf(aId)).toBe(800_000n);
  });

  it('BR-39: kechiriladi — balans 0, toʻlov va joriy oy tegilmaydi, audit', async () => {
    const res = await writeOff({
      throughPeriod: prev,
      reason: 'Hisobni noldan boshlash',
      expectedTotal: '800000',
    });
    expect(res.statusCode).toBe(201);
    expect(res.json<DebtWriteOffResult>()).toEqual({ studentCount: 1, total: '800000' });

    expect(await balanceOf(aId)).toBe(0n);
    expect(await balanceOf(bId)).toBe(400_000n);
    const wo = await db
      .select({ amount: ledgerEntries.amount })
      .from(ledgerEntries)
      .where(and(eq(ledgerEntries.studentId, aId), eq(ledgerEntries.entryType, 'write_off')));
    expect(wo.map((r) => r.amount).sort()).toEqual([-300_000n, -500_000n].sort());
    // To'lov kassada va taqsimotda o'z joyida qoladi.
    expect((await db.select().from(payments).where(eq(payments.studentId, aId))).length).toBe(1);

    const status = async (id: string) =>
      (await db.select({ s: invoices.status }).from(invoices).where(eq(invoices.id, id)))[0]?.s;
    expect(await status(aOld.invoiceId)).toBe('void');
    expect(await status(aPart.invoiceId)).toBe('paid');
    expect(await status(bCur.invoiceId)).toBe('open');

    const [log] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'billing.debt.write_off'), eq(auditLogs.entityId, aId)));
    expect(log?.after).toMatchObject({ writtenOff: '800000', throughPeriod: prev });
  });

  it('BR-39: qayta ishga tushirish xavfsiz — ikkinchi marta hech narsa yozilmaydi', async () => {
    const body = (await preview(prev)).json<DebtWriteOffPreview>();
    expect(body.total).toBe('0');
    const res = await writeOff({ throughPeriod: prev, reason: 'Takror', expectedTotal: '0' });
    expect(res.json<DebtWriteOffResult>()).toEqual({ studentCount: 0, total: '0' });
    expect(await balanceOf(aId)).toBe(0n);
  });

  it('BR-39: keyingi toʻlov kechirilgan oyga ketmaydi — avans boʻladi', async () => {
    const res = await call('POST', 'billing/payments', 'admin', {
      studentId: aId,
      amount: '100000',
      method: 'cash',
      idempotencyKey: `wo-pay-${process.pid}`,
    });
    expect(res.statusCode).toBe(201);
    expect(await balanceOf(aId)).toBe(-100_000n);
  });
});
