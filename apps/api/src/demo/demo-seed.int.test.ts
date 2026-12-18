import { closeDb, createDb, type Database, seed } from '@lg/db';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { expectMoneyInvariants } from '../test/money-invariants.js';
import { createUserWithRole } from '../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../test/test-app.js';
import { assertDemoAllowed, type DemoSeedResult, seedDemo } from './demo-seed.js';

let t: TestApp;
let db: Database;
let first: DemoSeedResult;

const counts = async () => {
  const [row] = await db.execute<Record<string, number>>(sql`SELECT
    (SELECT count(*) FROM groups WHERE status = 'active')::int AS groups,
    (SELECT count(*) FROM students)::int AS students,
    (SELECT count(*) FROM enrollments)::int AS enrollments,
    (SELECT count(*) FROM invoices)::int AS invoices,
    (SELECT count(*) FROM payments)::int AS payments,
    (SELECT count(*) FROM payments WHERE paid_at < date_trunc('month', now()) - interval '1 day')::int AS earlier,
    (SELECT count(*) FROM (SELECT 1 FROM ledger_entries GROUP BY student_id
       HAVING sum(amount) > 0) d)::int AS debtors`);
  if (!row) throw new Error('sanoq qaytmadi');
  return row;
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  await createUserWithRole(db, 'director');
  first = await seedDemo(t.app, db);
}, 120_000);
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('demo:seed (R-02c)', () => {
  it('40 oʻquvchiga ikki oylik hisob, toʻlovlar reja boʻyicha, pul invariantlari butun', async () => {
    const c = await counts();
    expect(first).toMatchObject({ created: true, students: 40 });
    expect(c).toMatchObject({ groups: 3, students: 40, enrollments: 40 });
    expect(c['invoices']).toBe(80);
    expect(c['payments']).toBe(first.payments);
    expect(first.payments).toBe(28 * 2 + 8); // 28 kishi ikki oy, 8 kishi bir oy, 4 kishi toʻlamagan
    expect(c['debtors']).toBe(12);
    expect(c['earlier']).toBe(36); // oʻtgan oy toʻlovlari oʻsha oyning 10-kunida
    await expectMoneyInvariants(db);
  });

  it('idempotent: qayta ishga tushirish hech narsa qoʻshmaydi', async () => {
    const before = await counts();
    const again = await seedDemo(t.app, db);
    expect(again).toMatchObject({ created: false, students: 40 });
    expect(await counts()).toEqual(before);
  }, 120_000);

  it('prod himoyasi: faqat staging/development', () => {
    for (const env of ['production', 'test', undefined])
      expect(() => assertDemoAllowed(env)).toThrow(/faqat staging/);
    expect(() => assertDemoAllowed('staging')).not.toThrow();
  });
});
