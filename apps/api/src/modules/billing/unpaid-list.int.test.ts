import type { RoleCode, UnpaidList } from '@lg/contracts';
import { closeDb, createDb, type Database, seed } from '@lg/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';

/** MS-24: shu oy kim toʻlamagan (markaz boʻyicha) — hisob group-payments bilan bir xil (BR-12). */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
const students: Record<string, string> = {};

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

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const id = async (url: string, body: object) =>
    (await call('POST', url, 'admin', body)).json<{ id: string }>().id;
  const courseId = await id('courses', {
    name: 'Fizika',
    defaultMonthlyPrice: '400000',
    lessonDurationMin: 60,
  });
  const groupId = await id('groups', {
    courseId,
    name: 'FIZ-1',
    maxStudents: 10,
    startDate: '2026-11-01',
    monthlyPrice: '400000',
  });
  for (const name of ['Toʻlagan Aziz', 'Qisman Bek', 'Qarzdor Vali']) {
    students[name] = await id('students', { fullName: name });
    await call('POST', 'enrollments', 'admin', {
      studentId: students[name],
      groupId,
      startDate: '2026-11-01',
    });
  }
  await call('POST', 'billing/invoices/generate', 'director', { period: '2026-11' });
  const pay = (name: string, amount: string) =>
    call('POST', 'billing/payments', 'admin', {
      studentId: students[name],
      amount,
      method: 'cash',
    });
  await pay('Toʻlagan Aziz', '400000');
  await pay('Qisman Bek', '150000');
});

afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('GET billing/payments/unpaid (MS-24)', () => {
  it('toʻlamagan va qisman toʻlagan — qolgan summa bilan, alifbo boʻyicha; toʻlagan yoʻq', async () => {
    const res = await call('GET', 'billing/payments/unpaid?period=2026-11', 'admin');
    expect(res.statusCode).toBe(200);
    const r = res.json<UnpaidList>();
    expect(r.items.map((i) => [i.student, i.group, i.paid, i.remaining])).toEqual([
      ['Qarzdor Vali', 'FIZ-1', '0', '400000'],
      ['Qisman Bek', 'FIZ-1', '150000', '250000'],
    ]);
    expect(r.total).toBe('650000');
  });

  it('BR-16: toʻlov bekor qilinsa oʻquvchi toʻliq qarzi bilan roʻyxatga qaytadi', async () => {
    const vali = async () => {
      const res = await call('GET', 'billing/payments/unpaid?period=2026-11', 'admin');
      return res.json<UnpaidList>().items.find((i) => i.student === 'Qarzdor Vali');
    };
    const pay = await call('POST', 'billing/payments', 'admin', {
      studentId: students['Qarzdor Vali'],
      amount: '400000',
      method: 'cash',
    });
    expect(await vali()).toBeUndefined();
    const id = pay.json<{ id: string }>().id;
    const storno = await call('POST', `billing/payments/${id}/reverse`, 'admin', {
      reason: 'Xato oʻquvchiga yozilgan',
    });
    expect(storno.statusCode).toBe(201);
    expect(await vali()).toMatchObject({ due: '400000', paid: '0', remaining: '400000' });
  });

  it('hisobsiz oy — boʻsh roʻyxat', async () => {
    const r = (
      await call('GET', 'billing/payments/unpaid?period=2027-05', 'admin')
    ).json<UnpaidList>();
    expect(r).toEqual({ items: [], total: '0' });
  });

  it('forbidden: ustoz va ota-ona — 403; notoʻgʻri davr — 400', async () => {
    for (const role of ['teacher', 'guardian'] as const) {
      const res = await call('GET', 'billing/payments/unpaid?period=2026-11', role);
      expect(res.statusCode).toBe(403);
    }
    expect((await call('GET', 'billing/payments/unpaid?period=bad', 'admin')).statusCode).toBe(400);
  });
});
