import type { DebtWriteOffPreview, RoleCode } from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  createDb,
  type Database,
  invoiceLines,
  invoices,
  ledgerEntries,
  seed,
  students,
} from '@lg/db';
import { formatDateToYmd } from '@lg/domain';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

// Prod 2026-12-21: noyabr «noldan boshlangan», lekin uni yopgan to'lov storno qilingach
// 600 000 qarz qaytib chiqdi. Yopiq oy qoldig'i storno bilan qaytmasligi kerak (BR-39).
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;

const shift = (period: string, months: number): string => {
  const [y, m] = period.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + months, 1)).toISOString().slice(0, 7);
};
const cur = formatDateToYmd(new Date()).slice(0, 7);
const prev = shift(cur, -1);
const prev2 = shift(cur, -2);

let key = 0;
const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    ...(payload ? { payload } : {}),
    headers: {
      authorization: `Bearer ${tokens.get('director') ?? ''}`,
      'idempotency-key': `cms-${process.pid}-${++key}`,
    },
  });

const newStudent = async (fullName: string): Promise<string> => {
  const [s] = await db
    .insert(students)
    .values({ fullName, searchName: fullName.toLowerCase(), birthDate: '2012-01-01' })
    .returning({ id: students.id });
  return s!.id;
};

const bill = async (studentId: string, period: string, amount = 600_000n): Promise<void> => {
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
};

const pay = async (studentId: string, amount: number): Promise<string> => {
  const res = await call('POST', 'billing/payments', {
    studentId,
    amount: String(amount),
    method: 'cash',
  });
  expect(res.statusCode).toBe(201);
  return res.json<{ id: string }>().id;
};
const storno = async (paymentId: string): Promise<number> =>
  (await call('POST', `billing/payments/${paymentId}/reverse`, { reason: 'Xato toʻlov' }))
    .statusCode;

const closeThrough = async (period: string) => {
  const p = await call('GET', `billing/debt-write-off/preview?throughPeriod=${period}`);
  return call('POST', 'billing/debt-write-off', {
    throughPeriod: period,
    reason: 'Noldan boshlash',
    expectedTotal: p.json<DebtWriteOffPreview>().total,
  });
};

const balanceOf = async (studentId: string): Promise<bigint> => {
  const [r] = await db
    .select({ b: sql<string>`coalesce(sum(${ledgerEntries.amount}), 0)::text` })
    .from(ledgerEntries)
    .where(eq(ledgerEntries.studentId, studentId));
  return BigInt(r?.b ?? '0');
};
const writeOffs = async (studentId: string): Promise<bigint[]> =>
  (
    await db
      .select({ amount: ledgerEntries.amount })
      .from(ledgerEntries)
      .where(and(eq(ledgerEntries.studentId, studentId), eq(ledgerEntries.entryType, 'write_off')))
  ).map((r) => r.amount);
const invoiceOf = async (studentId: string, period: string) => {
  const [i] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.studentId, studentId), eq(invoices.period, period)));
  return i ? [i.status, i.total] : null;
};
const forgiveLogs = (studentId: string) =>
  db
    .select()
    .from(auditLogs)
    .where(
      and(eq(auditLogs.action, 'billing.closed_month.forgive'), eq(auditLogs.entityId, studentId)),
    );

const id: Record<string, string> = {};
const paid: Record<string, string> = {};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 4 });
  tokens = await tokensForAllRoles(t, db);

  for (const n of ['hodisa', 'ikkiOy', 'qisman', 'avans', 'parallel', 'takror', 'qarzdor']) {
    id[n] = await newStudent(n);
    await bill(id[n], prev);
  }
  await bill(id['hodisa']!, cur);
  await bill(id['ikkiOy']!, cur);
  paid['hodisa'] = await pay(id['hodisa']!, 600_000);
  paid['ikkiOy'] = await pay(id['ikkiOy']!, 1_000_000);
  paid['qisman'] = await pay(id['qisman']!, 250_000);
  await pay(id['qisman']!, 350_000);
  paid['avans'] = await pay(id['avans']!, 600_000);
  await pay(id['avans']!, 500_000);
  paid['parallel1'] = await pay(id['parallel']!, 200_000);
  paid['parallel2'] = await pay(id['parallel']!, 400_000);
  paid['takror'] = await pay(id['takror']!, 600_000);
});

afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('BR-39: yopiq oyni yopgan toʻlov storno qilinsa, qarz qaytmaydi', () => {
  it('oy hali yopilmagan — storno qarzni odatdagidek qaytaradi', async () => {
    const s = await newStudent('Ochiq oy');
    await bill(s, prev);
    expect(await storno(await pay(s, 600_000))).toBe(201);
    expect(await balanceOf(s)).toBe(600_000n);
    expect(await writeOffs(s)).toEqual([]);
    expect((await closeThrough(prev)).statusCode).toBe(201);
    expect(await balanceOf(s)).toBe(0n);
  });

  it('hodisa: yopiq oy qoldigʻi kechiriladi, joriy oy qarzi oʻz joyida, audit', async () => {
    const s = id['hodisa']!;
    expect(await storno(paid['hodisa']!)).toBe(201);
    expect(await balanceOf(s)).toBe(600_000n);
    expect(await invoiceOf(s, prev)).toEqual(['void', 0n]);
    expect(await invoiceOf(s, cur)).toEqual(['open', 600_000n]);
    expect(await writeOffs(s)).toEqual([-600_000n]);
    const logs = await forgiveLogs(s);
    expect(logs).toHaveLength(1);
    expect(logs[0]?.before).toEqual({ debt: '600000' });
    expect(logs[0]?.after).toMatchObject({
      writtenOff: '600000',
      closedThrough: prev,
      periods: [prev],
      paymentId: paid['hodisa'],
    });
  });

  it('toʻlov ikki oyga boʻlingan — faqat yopiq oy qismi kechiriladi, ochiq oy qarzi qaytadi', async () => {
    const s = id['ikkiOy']!;
    expect(await balanceOf(s)).toBe(200_000n);
    expect(await storno(paid['ikkiOy']!)).toBe(201);
    expect(await balanceOf(s)).toBe(600_000n);
    expect(await invoiceOf(s, cur)).toEqual(['open', 600_000n]);
    expect(await writeOffs(s)).toEqual([-600_000n]);
  });

  it('yopiq oyni ikki toʻlov yopgan — faqat bekor qilingani kechiriladi', async () => {
    const s = id['qisman']!;
    expect(await storno(paid['qisman']!)).toBe(201);
    expect(await balanceOf(s)).toBe(0n);
    expect(await invoiceOf(s, prev)).toEqual(['paid', 350_000n]);
    expect(await writeOffs(s)).toEqual([-250_000n]);
  });

  it('BR-12: boshqa toʻlov avansi yopiq oyga ketmaydi', async () => {
    const s = id['avans']!;
    expect(await storno(paid['avans']!)).toBe(201);
    expect(await balanceOf(s)).toBe(-500_000n);
    expect(await invoiceOf(s, prev)).toEqual(['void', 0n]);
  });

  it('parallel: bitta oyni yopgan ikki toʻlov birga storno — har qism bir marta kechiriladi', async () => {
    const s = id['parallel']!;
    const codes = await Promise.all([storno(paid['parallel1']!), storno(paid['parallel2']!)]);
    expect(codes).toEqual([201, 201]);
    expect(await balanceOf(s)).toBe(0n);
    expect((await writeOffs(s)).sort()).toEqual([-200_000n, -400_000n]);
  });

  it('parallel: bitta toʻlov ikki marta storno — bittasi oʻtadi, bir marta kechiriladi', async () => {
    const s = id['takror']!;
    const codes = await Promise.all([storno(paid['takror']!), storno(paid['takror']!)]);
    expect(codes.sort()).toEqual([201, 409]);
    expect(await balanceOf(s)).toBe(0n);
    expect(await writeOffs(s)).toEqual([-600_000n]);
    expect(await forgiveLogs(s)).toHaveLength(1);
  });

  it('T-145: oy yopilgandan keyin ataylab kiritilgan eski qarz storno bilan qaytadi', async () => {
    const s = await newStudent('Eski qarz');
    await bill(s, prev);
    expect(await storno(await pay(s, 600_000))).toBe(201);
    expect(await balanceOf(s)).toBe(600_000n);
    expect(await invoiceOf(s, prev)).toEqual(['open', 600_000n]);
    expect(await writeOffs(s)).toEqual([]);
  });

  it('T-525: qayta ochilgan joriy oy qarzi qaytadi, oldingi oy kechiriladi', async () => {
    const s = await newStudent('Qayta ochilgan');
    await bill(s, prev);
    await bill(s, cur);
    const p = await pay(s, 1_200_000);
    expect((await closeThrough(cur)).statusCode).toBe(201);
    await db.insert(auditLogs).values({
      action: 'billing.month.reopen',
      entity: 'invoice_period',
      after: { period: cur, closedThrough: prev },
      at: new Date(),
    });
    expect(await storno(p)).toBe(201);
    expect(await balanceOf(s)).toBe(600_000n);
    expect(await invoiceOf(s, prev)).toEqual(['void', 0n]);
    expect(await invoiceOf(s, cur)).toEqual(['open', 600_000n]);
  });

  it('parallel: oy yopilayotgan paytdagi storno yopilishni kutadi — qarz qolmaydi', async () => {
    const debtor = await newStudent('Yopishda qarzdor');
    const s = await newStudent('Yopishda storno');
    await bill(debtor, prev2);
    await bill(s, prev2);
    const p = await pay(s, 600_000);
    let closing: ReturnType<typeof closeThrough> | undefined;
    let reversal: Promise<number> | undefined;
    // Qarzdor qulflangan — yopish nomzodlarni o'qib bo'lib kutadi; storno aynan shu oraliqda.
    await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM students WHERE id = ${debtor} FOR UPDATE`);
      closing = closeThrough(prev);
      await new Promise((r) => setTimeout(r, 700));
      reversal = storno(p);
      await new Promise((r) => setTimeout(r, 700));
    });
    expect((await closing!).statusCode).toBe(201);
    expect(await reversal!).toBe(201);
    expect(await balanceOf(debtor)).toBe(0n);
    expect(await balanceOf(s)).toBe(0n);
  });
});
