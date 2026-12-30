import type { PaymentHistory, PaymentView, RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, seed } from '@lg/db';
import { formatDateToYmd } from '@lg/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
const today = formatDateToYmd(new Date());
let key = 0;

const call = (method: 'GET' | 'POST', url: string, role: RoleCode, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    ...(payload ? { payload } : {}),
    headers: {
      authorization: `Bearer ${tokens.get(role) ?? ''}`,
      'idempotency-key': `ph-${process.pid}-${++key}`,
    },
  });
const history = async (q = '') =>
  (
    await call('GET', `billing/payments/history?from=${today}&to=${today}${q}`, 'admin')
  ).json<PaymentHistory>();

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
});
afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('GET /billing/payments/history (T-153, MS-24)', () => {
  it('toʻlov, storno va qaytarish — bitta roʻyxatda; jami sof; sahifalash takrorsiz', async () => {
    const student = (await call('POST', 'students', 'admin', { fullName: 'Tarix Testov' })).json<{
      id: string;
    }>().id;
    const pay = async (amount: string, method: string) =>
      (
        await call('POST', 'billing/payments', 'admin', { studentId: student, amount, method })
      ).json<{ id: string }>().id;
    const wrong = await pay('100000', 'cash');
    await pay('300000', 'card');
    const reverse = { reason: 'Xato kiritilgan' };
    await call('POST', `billing/payments/${wrong}/reverse`, 'admin', reverse);
    await call('POST', 'billing/payments/refund', 'director', {
      studentId: student,
      amount: '50000',
      method: 'cash',
      reason: 'Ortiqcha toʻlangan',
    });

    const all = await history();
    expect(all.total).toBe('250000');
    expect(all.items.map((i) => [i.kind, i.amount, i.cancelled])).toEqual([
      ['refund', '-50000', false],
      ['reversal', '-100000', false],
      ['payment', '300000', false],
      ['payment', '100000', true],
    ]);
    expect(all.items[0]?.student).toBe('Tarix Testov');
    expect((await history('&method=card')).items).toHaveLength(1);

    // Almashtirgich: «toʻlaganlar» — bekor qilingan, storno va qaytarishsiz; «bekor qilinganlar» — sabab bilan.
    const paid = await history('&view=paid');
    expect(paid.items.map((i) => i.amount)).toEqual(['300000']);
    expect(paid.counts).toEqual({ paid: 1, cancelled: 1 });
    const gone = await history('&view=cancelled');
    expect(gone.items).toHaveLength(1);
    expect(gone.items[0]).toMatchObject({ amount: '100000', cancelReason: 'Xato kiritilgan' });
    expect(gone.items[0]?.cancelledAt).not.toBeNull();
    expect(gone.total).toBe('250000');

    const first = await history('&limit=3');
    const second = await history(`&limit=3&cursor=${first.nextCursor ?? ''}`);
    expect([...first.items, ...second.items].map((i) => i.id)).toEqual(all.items.map((i) => i.id));
    expect(second.nextCursor).toBeNull();

    // BR-16: storno qilingan to'lov va storno yozuvining o'zi qayta bekor qilinmaydi.
    for (const i of all.items.filter((x) => x.amount !== '300000')) {
      const view = await call('GET', `billing/payments/${i.id}/view`, 'director');
      expect(view.json<PaymentView>().canReverseNow).toBe(false);
    }
  });

  it('tartib serverda: summa va ism boʻyicha, sahifalab ham; usul boʻyicha jami', async () => {
    const make = async (fullName: string, amount: string, method: string) => {
      const studentId = (await call('POST', 'students', 'admin', { fullName })).json<{
        id: string;
      }>().id;
      await call('POST', 'billing/payments', 'admin', { studentId, amount, method });
    };
    await make('Oʻrin Aliyev', '900000', 'bank');
    await make('Anvar Karimov', '10000', 'bank');

    const byAmount = await history('&view=paid&sort=amount&dir=asc');
    const amounts = byAmount.items.map((x) => Number(x.amount));
    expect(amounts).toEqual([...amounts].sort((a, b) => a - b));

    const byName = await history('&view=paid&sort=name&dir=asc');
    expect(byName.items[0]?.student).toBe('Anvar Karimov');
    for (const sort of ['name&dir=asc', 'name&dir=desc', 'amount&dir=desc', 'date&dir=asc']) {
      const whole = await history(`&sort=${sort}`);
      const ids: string[] = [];
      let cursor = '';
      do {
        const page = await history(`&sort=${sort}&limit=2${cursor}`);
        ids.push(...page.items.map((x) => x.id));
        cursor = page.nextCursor ? `&cursor=${page.nextCursor}` : '';
      } while (cursor);
      expect(ids).toEqual(whole.items.map((x) => x.id));
    }

    // Usul filtri jami summaga taʼsir qiladi, usullar boʻyicha taqsimotga — yoʻq.
    const all = await history();
    const filtered = await history('&method=bank');
    expect(filtered.total).toBe('910000');
    expect(filtered.byMethod).toEqual(all.byMethod);
    expect(all.byMethod.bank).toBe('910000');
  });

  it('forbidden: ustoz (403), ota-ona (403); kelishmagan davr — 400', async () => {
    for (const role of ['teacher', 'guardian'] as const) {
      const res = await call('GET', `billing/payments/history?from=${today}&to=${today}`, role);
      expect(res.statusCode).toBe(403);
    }
    const bad = await call(
      'GET',
      'billing/payments/history?from=2026-02-02&to=2026-02-01',
      'admin',
    );
    expect(bad.statusCode).toBe(400);
  });
});
