import type { PayrollRunDetail, RoleCode } from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  invoiceLines,
  invoices,
  paymentAllocationMoves,
  paymentAllocations,
  payments,
  seed,
} from '@lg/db';
import { formatDateToYmd } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { BillingBalanceRepository } from '../billing/billing-balance.repository.js';

/** T-636: hisob tuzatilganda boʻshab, qayta taqsimlangan pul ustoz foiziga ikkinchi marta kirmaydi. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let teacherId = '';
let groupId = '';

const CUR = formatDateToYmd(new Date()).slice(0, 7);
const [y, m] = CUR.split('-').map(Number) as [number, number];
const PREV = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
const paidAt = new Date(`${PREV}-10T07:00:00Z`);

const call = (url: string, payload?: object, role: RoleCode = 'director') =>
  t.app.inject({
    method: 'POST',
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${tokens.get(role)!}` },
  });
const create = async (url: string, payload: object) => {
  const res = await call(url, payload, 'admin');
  expect(res.statusCode, `${url}: ${res.body}`).toBe(201);
  return res.json<{ id: string }>().id;
};
/** Ustozning shu oydagi 50% ulushi. */
const share = async (period: string): Promise<bigint> => {
  const run = (await call('payroll/runs/generate', { period })).json<PayrollRunDetail>();
  return BigInt(run.teachers.find((x) => x.teacherId === teacherId)?.totalNet ?? '0');
};

/** Oʻtgan oyda toʻlangan hisob: bitta toʻlov, bitta qator (`extra` — toʻlovning avansda qolgani). */
async function paidStudent(name: string, amount: bigint, extra = 0n) {
  const studentId = await create('students', { fullName: name });
  const enrollmentId = await create('enrollments', {
    studentId,
    groupId,
    startDate: `${PREV}-01`,
  });
  const [pay] = await db
    .insert(payments)
    .values({
      studentId,
      amount: amount + extra,
      method: 'cash',
      paidAt,
      idempotencyKey: `mv-${name}`,
    })
    .returning();
  const lineId = await bill({ studentId, enrollmentId, period: PREV, amount });
  await db
    .insert(paymentAllocations)
    .values({ paymentId: pay!.id, invoiceLineId: lineId, amount, createdAt: paidAt });
  return { studentId, enrollmentId, lineId, paymentId: pay!.id };
}

async function bill(b: {
  studentId: string;
  enrollmentId: string;
  period: string;
  amount: bigint;
}): Promise<string> {
  const [inv] = await db
    .insert(invoices)
    .values({
      studentId: b.studentId,
      period: b.period,
      dueDate: `${b.period}-10`,
      total: b.amount,
    })
    .returning();
  const [line] = await db
    .insert(invoiceLines)
    .values({
      invoiceId: inv!.id,
      enrollmentId: b.enrollmentId,
      kind: 'tuition',
      amount: b.amount,
      description: b.period,
    })
    .returning();
  return line!.id;
}

/** Sana yoki narx tuzatilgandagi kabi: qator kamayadi, ortiqcha pul boʻshab qayta taqsimlanadi. */
const rebalance = (studentId: string, change?: { lineId: string; amount: bigint }) =>
  db.transaction(async (tx) => {
    const balance = t.app.get(BillingBalanceRepository);
    await balance.lockStudent(tx, studentId);
    if (change)
      await tx
        .update(invoiceLines)
        .set({ amount: change.amount })
        .where(eq(invoiceLines.id, change.lineId));
    await balance.releaseOverpaid(tx, studentId);
    await balance.applyAdvance(tx, studentId);
  });

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  teacherId = await createUserWithRole(db, 'teacher', '+998907770033');
  const courseId = await create('courses', {
    name: 'Kimyo',
    defaultMonthlyPrice: '400000',
    lessonDurationMin: 60,
  });
  groupId = await create('groups', {
    courseId,
    name: 'K-1',
    maxStudents: 10,
    startDate: `${PREV}-01`,
    teachers: [{ teacherId, role: 'main' }],
  });
  const res = await call('payroll/contracts', {
    teacherId,
    type: 'percent',
    percentBp: 5000,
    base: 'collected',
    validFrom: `${PREV}-01`,
  });
  expect(res.statusCode, res.body).toBe(201);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('BR-24 (T-636): koʻchgan pul ustoz foizida bir marta', () => {
  it('tasdiqlangan oydan keyin boʻshagan pul yangi hisobga oʻtsa — yangi oyda qayta sanalmaydi', async () => {
    const s = await paidStudent('Ali Valiyev', 400_000n);
    const first = await share(PREV);
    expect(first).toBe(200_000n); // 50% × 400 000
    const nextLine = await bill({ ...s, period: CUR, amount: 400_000n });
    await rebalance(s.studentId, { lineId: s.lineId, amount: 100_000n });
    const [moved] = await db
      .select()
      .from(paymentAllocations)
      .where(eq(paymentAllocations.invoiceLineId, nextLine));
    expect(moved?.amount).toBe(300_000n);
    // −300 000 (boʻshadi) + 300 000 (qayta qoʻllandi): ikki oy jami — haqiqiy tushum
    expect(await share(PREV)).toBe(200_000n);
    expect(await share(CUR)).toBe(0n);
  });

  it('mavjud taqsimotga qoʻshilgan pul qoʻshilgan oyda sanaladi, eski oy oʻzgarmaydi', async () => {
    const before = { prev: await share(PREV), cur: await share(CUR) };
    const s = await paidStudent('Soli Aliyev', 200_000n, 600_000n);
    expect(await share(PREV)).toBe(before.prev + 100_000n);
    await rebalance(s.studentId, { lineId: s.lineId, amount: 800_000n });
    expect(await share(PREV)).toBe(before.prev + 100_000n);
    expect(await share(CUR)).toBe(before.cur + 300_000n);
  });

  it('boʻshab avansda qolgan pul oʻsha oy ayriladi; tarix oʻzgartirilmaydi', async () => {
    const before = await share(CUR);
    const s = await paidStudent('Vali Karimov', 400_000n);
    await rebalance(s.studentId, { lineId: s.lineId, amount: 0n });
    expect(await share(CUR)).toBe(before - 200_000n);
    const mine = eq(paymentAllocationMoves.paymentId, s.paymentId);
    const moves = await db.select().from(paymentAllocationMoves).where(mine);
    expect(moves.map((x) => x.amount).sort()).toEqual([-400_000n, 400_000n]);
    await expect(db.delete(paymentAllocationMoves).where(mine)).rejects.toThrow();
  });
});
