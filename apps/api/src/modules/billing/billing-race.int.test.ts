import { randomUUID } from 'node:crypto';
import { DEFAULT_BRANCH_ID, type RoleCode } from '@lg/contracts';
import {
  closeDb,
  courses,
  createDb,
  type Database,
  enrollments,
  groups,
  invoices,
  payments,
  seed,
  students,
} from '@lg/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AuditService } from '../../common/audit/audit.service.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { BillingGeneratorService } from './billing-generator.service.js';

/** T-633: oylik hisob va toʻlov — yozuv paytidagi holat boʻyicha, izsiz toʻlov yoʻq. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let groupId = '';
const PERIOD = '2026-12';

async function student(fullName: string): Promise<string> {
  const [s] = await db
    .insert(students)
    .values({ branchId: DEFAULT_BRANCH_ID, fullName, searchName: fullName.toLowerCase() })
    .returning();
  return s!.id;
}
const invoicesOf = (id: string) => db.select().from(invoices).where(eq(invoices.studentId, id));

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 3 });
  tokens = await tokensForAllRoles(t, db);
  const branchId = DEFAULT_BRANCH_ID;
  const [c] = await db
    .insert(courses)
    .values({ branchId, name: 'Poyga', defaultMonthlyPrice: 600_000n, lessonDurationMin: 60 })
    .returning();
  const [g] = await db
    .insert(groups)
    .values({
      branchId,
      courseId: c!.id,
      name: 'Poyga-1',
      monthlyPrice: 600_000n,
      maxStudents: 10,
      status: 'active',
      startDate: '2026-11-01',
      gradingConfig: { scale: '0_5', kinds: ['homework'] },
    })
    .returning();
  groupId = g!.id;
});
afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('T-633: oylik hisob (BR-2)', () => {
  it('roʻyxat olingach guruhdan chiqqan oʻquvchiga eski holat boʻyicha hisob yozilmaydi', async () => {
    const [left, stays] = [await student('Ketgan Testov'), await student('Qolgan Testov')];
    await db
      .insert(enrollments)
      .values([left, stays].map((studentId) => ({ studentId, groupId, startDate: '2026-11-01' })));
    let running: Promise<unknown> = Promise.resolve();
    await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM students WHERE id = ${left} FOR UPDATE`);
      running = t.app.get(BillingGeneratorService).generateMonthlyInvoices(PERIOD);
      // Generator shu oʻquvchi qulfini kutib qolguncha
      await vi.waitFor(
        async () => {
          const [w] = await db.execute<{ n: number }>(sql`
            SELECT count(*)::int AS n FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'`);
          expect(w?.n).toBeGreaterThan(0);
        },
        { timeout: 10_000, interval: 50 },
      );
      await tx
        .update(enrollments)
        .set({ endDate: '2026-11-30', endReason: 'left' })
        .where(eq(enrollments.studentId, left));
    });
    await running;
    expect(await invoicesOf(left)).toHaveLength(0);
    expect((await invoicesOf(stays)).map((i) => i.total)).toEqual([600_000n]);
  });
});

describe('T-633: toʻlov va audit — bitta tranzaksiya', () => {
  it('audit yozilmasa, toʻlov ham yozilmaydi', async () => {
    const studentId = await student('Auditsiz Testov');
    const send = () =>
      t.app.inject({
        method: 'POST',
        url: '/api/billing/payments',
        payload: { studentId, amount: '100000', method: 'cash' },
        headers: {
          authorization: `Bearer ${tokens.get('admin') ?? ''}`,
          'idempotency-key': randomUUID(),
        },
      });
    const audit = vi.spyOn(t.app.get(AuditService), 'record');
    audit.mockRejectedValueOnce(new Error('ulanish uzildi'));
    expect((await send()).statusCode).toBe(500);
    audit.mockRestore();
    const rows = () => db.select().from(payments).where(eq(payments.studentId, studentId));
    expect(await rows()).toHaveLength(0);
    expect((await send()).statusCode).toBe(201);
    expect(await rows()).toHaveLength(1);
  });
});
