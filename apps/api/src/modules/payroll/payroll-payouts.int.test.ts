import type { PayrollRunDetail, RoleCode } from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  createDb,
  type Database,
  payrollItems,
  payrollPayouts,
  payrollRuns,
  seed,
} from '@lg/db';
import { DEFAULT_BRANCH_ID } from '@lg/contracts';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { PayrollCron } from './payroll.cron.js';

// BR-50 (T-522): hisoblandi / berildi / qoldi va har ustozga alohida «berildi».
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let [a, b] = ['', ''];
let runId = '';

const call = (method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object, token?: string) =>
  t.app.inject({
    method,
    url: `/api/payroll/${url}`,
    payload,
    headers: { authorization: `Bearer ${token ?? tokens.get('director')!}` },
  });
const run = async (token?: string) =>
  (await call('GET', `runs/${runId}`, undefined, token)).json<PayrollRunDetail>();
const payout = (teacherId: string, amount: string) =>
  call('POST', `runs/${runId}/payouts`, { teacherId, amount });
const codeOf = (res: { json: <T>() => T }) => res.json<{ code: string }>().code;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  a = await createUserWithRole(db, 'teacher');
  b = await createUserWithRole(db, 'teacher');
});

/** A: 5 000 000 ishlagan, 1 000 000 avans ushlangan; B: 2 000 000. */
beforeEach(async () => {
  await db.delete(payrollPayouts);
  await db.delete(payrollRuns);
  const [r] = await db
    .insert(payrollRuns)
    .values({ branchId: DEFAULT_BRANCH_ID, period: '2026-08', status: 'approved' })
    .returning();
  runId = r!.id;
  await db.insert(payrollItems).values([
    { runId, teacherId: a, kind: 'fixed', amount: 5_000_000n },
    { runId, teacherId: a, kind: 'advance', amount: -1_000_000n },
    { runId, teacherId: b, kind: 'percent', amount: 2_000_000n },
  ]);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('BR-50: oylik berildi', () => {
  it('boʻlib berish: hisoblandi = berildi + qoldi; oxirgisida hisob «toʻlangan»', async () => {
    expect((await run()).balance).toEqual({
      accrued: '7000000',
      given: '1000000',
      left: '6000000',
    });
    expect((await payout(a, '1500000')).statusCode).toBe(201);
    const part = await run();
    const mine = part.teachers.find((x) => x.teacherId === a);
    expect(mine?.balance).toEqual({ accrued: '5000000', given: '2500000', left: '2500000' });
    expect(mine?.payouts).toHaveLength(1);
    expect(part.status).toBe('approved');

    await payout(b, '2000000');
    expect((await run()).status).toBe('approved');
    await payout(a, '2500000');
    const done = await run();
    expect([done.status, done.balance.left, done.balance.given]).toEqual(['paid', '0', '7000000']);
  });

  it('qoldiqdan koʻp — rad; bir vaqtda ikki marta bosish — bittasi oʻtadi', async () => {
    expect(codeOf(await payout(a, '4000001'))).toBe('PAYOUT_EXCEEDS_LEFT');
    const twice = await Promise.all([payout(a, '4000000'), payout(a, '4000000')]);
    expect(twice.map((r) => r.statusCode).sort()).toEqual([201, 400]);
    expect((await run()).teachers.find((x) => x.teacherId === a)?.balance.left).toBe('0');
  });

  it('BR-27: qoralamaga berilmaydi; «hammaga berildi» — qolganlari, takrori xavfsiz', async () => {
    await payout(a, '1000000');
    for (let i = 0; i < 2; i++)
      expect((await call('POST', `runs/${runId}/pay`, {})).statusCode).toBe(201);
    const done = await run();
    expect([done.status, done.balance.left]).toEqual(['paid', '0']);
    expect(done.teachers.find((x) => x.teacherId === a)?.payouts.map((p) => p.amount)).toEqual([
      '1000000',
      '3000000',
    ]);
    await db.update(payrollRuns).set({ status: 'draft' }).where(eq(payrollRuns.id, runId));
    expect(codeOf(await payout(a, '1'))).toBe('PAYROLL_NOT_APPROVED');
    expect(codeOf(await call('POST', `runs/${runId}/pay`, {}))).toBe('PAYROLL_NOT_APPROVED');
  });

  it('xato belgilangani olib tashlanadi: qoldiq qaytadi, summa auditda', async () => {
    await call('POST', `runs/${runId}/pay`, {});
    const [p] = (await run()).teachers.find((x) => x.teacherId === b)!.payouts;
    const url = `runs/${runId}/payouts/${p!.id}`;
    expect((await call('DELETE', url)).statusCode).toBe(204);
    expect((await call('DELETE', url)).statusCode).toBe(404);
    const back = await run();
    expect([back.status, back.paidAt, back.balance.left]).toEqual(['approved', null, '2000000']);
    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, 'payroll.payout_remove'));
    expect(logs[0]?.before).toMatchObject({ teacherId: b, amount: '2000000' });
  });

  it('ustoz faqat oʻzinikini koʻradi; yozish — faqat Director', async () => {
    await payout(b, '500000');
    const own = await run(await tokenFor(t, db, a, 'teacher'));
    expect(own.balance).toEqual({ accrued: '5000000', given: '1000000', left: '4000000' });
    expect(JSON.stringify(own)).not.toContain(b);
    for (const role of ['admin', 'teacher', 'guardian', 'student'] as const) {
      const token = tokens.get(role)!;
      const body = { teacherId: a, amount: '1' };
      expect((await call('POST', `runs/${runId}/payouts`, body, token)).statusCode).toBe(403);
      const url = `runs/${runId}/payouts/${runId}`;
      expect((await call('DELETE', url, undefined, token)).statusCode).toBe(403);
    }
  });
});

describe('BR-50: kechki yangilash', () => {
  it('shartnoma boʻlsa joriy oy qoralamasi oʻzi chiqadi; tasdiqlangani oʻzgarmaydi', async () => {
    const cron = t.app.get(PayrollCron);
    await cron.refreshDrafts();
    expect(await db.select().from(payrollRuns)).toHaveLength(1);
    const today = new Date(Date.now() + 5 * 3_600_000).toISOString();
    await call('POST', 'contracts', {
      teacherId: b,
      type: 'fixed',
      fixedAmount: '3000000',
      validFrom: `${today.slice(0, 7)}-01`,
    });
    await cron.refreshDrafts();
    await cron.refreshDrafts();
    const runs = await db.select().from(payrollRuns).orderBy(payrollRuns.period);
    expect(runs.map((r) => [r.period, r.status, r.totalAmount])).toEqual([
      ['2026-08', 'approved', 0n],
      [today.slice(0, 7), 'draft', 3_000_000n],
    ]);
  });
});
