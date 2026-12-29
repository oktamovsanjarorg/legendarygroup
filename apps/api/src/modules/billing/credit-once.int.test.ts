import { randomUUID } from 'node:crypto';
import { DEFAULT_BRANCH_ID, type RoleCode } from '@lg/contracts';
import {
  closeDb,
  courses,
  createDb,
  type Database,
  enrollments,
  groups,
  invoiceLines,
  invoices,
  lessons,
  seed,
  students,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { dispatchEvents } from '../../test/dispatch-event.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { BillingGeneratorService } from './billing-generator.service.js';
import { EnrollmentBillingService } from './enrollment-billing.service.js';
import { openEnrollmentIds } from './group-billing.repository.js';

/** T-542: «Toʻlov holati» va davom ettirilgan guruh hisobni ham, BR-5 kreditini ham buzmaydi. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let courseId = '';
const [DEC, JAN, FEB] = ['2026-12', '2027-01', '2027-02'];
let today = `${JAN}-12`;

const generate = (p: string) => t.app.get(BillingGeneratorService).generateMonthlyInvoices(p);

/** Dekabrda 12 dars, oxirgi `cancelled` tasi markaz tomonidan bekor qilingan (BR-5). */
async function group(monthlyPrice: bigint, cancelled = 0): Promise<string> {
  const [g] = await db
    .insert(groups)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      courseId,
      name: `T542-${randomUUID().slice(0, 8)}`,
      monthlyPrice,
      maxStudents: 10,
      status: 'active',
      startDate: `${DEC}-01`,
      gradingConfig: { scale: '0_5', kinds: ['homework'] },
    })
    .returning();
  const groupId = g!.id;
  await db.insert(lessons).values(
    Array.from({ length: 12 }, (_, i) => ({
      groupId,
      date: `${DEC}-${String(2 + i * 2).padStart(2, '0')}`,
      startTime: '09:00',
      endTime: '10:00',
      ...(i >= 12 - cancelled
        ? { status: 'cancelled' as const, cancelSource: 'manual' as const, cancelledAt: new Date() }
        : {}),
    })),
  );
  return groupId;
}

async function student(fullName: string, ...ins: { groupId: string; startDate?: string }[]) {
  const [s] = await db
    .insert(students)
    .values({ branchId: DEFAULT_BRANCH_ID, fullName, searchName: fullName.toLowerCase() })
    .returning();
  const rows = await db
    .insert(enrollments)
    .values(ins.map((i) => ({ startDate: `${DEC}-01`, ...i, studentId: s!.id })))
    .returning();
  return { id: s!.id, enrollments: rows.map((r) => r.id) };
}

async function amounts(studentId: string, p: string): Promise<Record<string, bigint>> {
  const rows = await db
    .select({ id: invoiceLines.enrollmentId, amount: invoiceLines.amount })
    .from(invoiceLines)
    .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
    .where(and(eq(invoices.studentId, studentId), eq(invoices.period, p)));
  return Object.fromEntries(rows.map((r) => [r.id, r.amount]));
}

const post = (url: string, payload: object) =>
  t.app.inject({
    method: 'POST',
    url: `/api/${url}`,
    payload,
    headers: {
      authorization: `Bearer ${tokens.get('director') ?? ''}`,
      'idempotency-key': randomUUID(),
    },
  });

const setup = async (id: string, input: { enrollmentId: string; startDate: string }[]) => {
  const res = await post(`billing/students/${id}/setup`, { enrollments: input, openingDebts: [] });
  expect(res.statusCode, res.body).toBe(200);
};

const setStatus = (id: string, status: 'active' | 'paused') =>
  db.update(groups).set({ status }).where(eq(groups.id, id));

/** `GroupResumed` ishlovchisi kabi: shu kundan hamma aʼzoga. */
async function resume(groupId: string, date: string): Promise<void> {
  await setStatus(groupId, 'active');
  const billing = t.app.get(EnrollmentBillingService);
  await db.transaction(async (tx) => {
    for (const id of await openEnrollmentIds(tx, groupId, date))
      await billing.billFirstMonth(tx, id, date);
  });
}

beforeAll(async () => {
  t = await createRealTestApp();
  vi.spyOn(t.app.get<Clock>(CLOCK_TOKEN), 'today').mockImplementation(() => today);
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const [c] = await db
    .insert(courses)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      name: 'T-542',
      defaultMonthlyPrice: 600_000n,
      lessonDurationMin: 60,
    })
    .returning();
  courseId = c!.id;
});
afterEach(async () => {
  today = `${JAN}-12`;
  await expectMoneyInvariants(db);
});
afterAll(async () => {
  vi.restoreAllMocks();
  await closeDb(db);
  await t.close();
});

describe('T-542: «Toʻlov holati» saqlansa hisob buzilmaydi', () => {
  it('BR-4: chiqib ketgan guruhning bekor boʻlgan oyi qarz boʻlib qaytmaydi', async () => {
    const [a, b] = [await group(600_000n), await group(400_000n)];
    const s = await student('Ketgan Testov', { groupId: a }, { groupId: b });
    const [inA = '', inB = ''] = s.enrollments;
    await generate(JAN);
    const left = await post(`enrollments/${inA}/end`, { endDate: `${DEC}-28`, reason: 'left' });
    expect(left.statusCode, left.body).toBe(200);
    await dispatchEvents(t, db, 'EnrollmentEnded');
    expect(await amounts(s.id, JAN)).toEqual({ [inA]: 0n, [inB]: 400_000n });

    await setup(s.id, [{ enrollmentId: inB, startDate: `${DEC}-01` }]);
    expect(await amounts(s.id, JAN)).toEqual({ [inA]: 0n, [inB]: 400_000n });
  });

  it('BR-5: bekor qilingan dars krediti sana tegilmasa ham, tuzatilsa ham saqlanadi', async () => {
    const a = await group(600_000n, 1);
    const s = await student('Kreditli Testov', { groupId: a });
    const [e = ''] = s.enrollments;
    await generate(DEC);
    await generate(JAN);
    expect(await amounts(s.id, JAN)).toEqual({ [e]: 550_000n });
    await setup(s.id, [{ enrollmentId: e, startDate: `${DEC}-01` }]);
    expect(await amounts(s.id, JAN)).toEqual({ [e]: 550_000n });
  });
});

describe('T-542: davom ettirilgan guruhda kredit bir marta (BR-5)', () => {
  /** A toʻxtagan paytda uning krediti B qatoridan ayrilgan. */
  const paused = async (name: string) => {
    const [a, b] = [await group(600_000n, 4), await group(400_000n)];
    const s = await student(name, { groupId: a }, { groupId: b });
    const [inA = '', inB = ''] = s.enrollments;
    await generate(DEC);
    await setStatus(a, 'paused');
    await generate(JAN);
    expect(await amounts(s.id, JAN)).toEqual({ [inB]: 200_000n });
    return { a, s, inA, inB };
  };

  it('shu oyda davom etsa: kredit boshqa guruhda berilgan — ikkinchi marta yoʻq', async () => {
    const { a, s, inA, inB } = await paused('Yanvarda Davom');
    await resume(a, `${JAN}-12`);
    // 600 000 × 20/31 kun, mingga pastga.
    expect(await amounts(s.id, JAN)).toEqual({ [inA]: 387_000n, [inB]: 200_000n });
  });

  it('keyingi oyda davom etsa ham', async () => {
    const { a, s, inA, inB } = await paused('Fevralda Davom');
    today = `${FEB}-01`;
    await setStatus(a, 'active');
    await generate(FEB);
    expect(await amounts(s.id, FEB)).toEqual({ [inA]: 600_000n, [inB]: 400_000n });
  });

  it('BR-3, Q-102: toʻxtaganda keyingi kunga yozilgan oʻquvchi birinchi oyi hisobsiz qolmaydi', async () => {
    const a = await group(600_000n);
    const day = (d: string) => ({
      groupId: a,
      startTime: '11:00',
      endTime: '12:00',
      date: `${JAN}-${d}`,
    });
    await db.insert(lessons).values(['04', '08', '14', '20'].map(day));
    const s = await student('Kelajak Testov', { groupId: a, startDate: `${JAN}-14` });
    await resume(a, `${JAN}-12`);
    expect(await amounts(s.id, JAN)).toEqual({ [s.enrollments[0] ?? '']: 300_000n });
  });
});
