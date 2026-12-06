import { closeDb, createDb, type Database, seed } from '@lg/db';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { BillingGeneratorService } from './billing-generator.service.js';

/**
 * T-504: oylik invoice generatsiyasi (BR-2, 1-sana 00:05) — markazning kutilgan hajmidan
 * kattaroq: 1000 o'quvchi, 50 guruh. Cron bitta job — vaqt chegarasi bilan; qayta ishga
 * tushirish dublikat bermaydi.
 */
const STUDENTS = 1000;
const GROUPS = 50;
const BUDGET_MS = 30_000;

let t: TestApp;
let db: Database;
let gen: BillingGeneratorService;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  gen = t.app.get(BillingGeneratorService);
  await db.execute(sql`
    WITH c AS (
      INSERT INTO courses (id, name, default_monthly_price, lesson_duration_min)
      VALUES (uuidv7(), 'Yuklama kursi', 500000, 90) RETURNING id
    )
    INSERT INTO groups (id, course_id, name, monthly_price, max_students, start_date, status, grading_config)
    SELECT uuidv7(), c.id, 'YG-' || g, 500000, 30, '2026-10-01', 'active', '{}'
    FROM c, generate_series(1, ${GROUPS}) g`);
  await db.execute(sql`
    INSERT INTO students (id, full_name, search_name)
    SELECT uuidv7(), 'Yuklama ' || i, 'yuklama ' || i FROM generate_series(1, ${STUDENTS}) i`);
  await db.execute(sql`
    INSERT INTO enrollments (id, student_id, group_id, start_date)
    SELECT uuidv7(), s.id, g.id, '2026-10-01'
    FROM (SELECT id, row_number() OVER (ORDER BY id) AS n FROM students WHERE full_name LIKE 'Yuklama %') s
    JOIN (SELECT id, row_number() OVER (ORDER BY id) AS n FROM groups WHERE name LIKE 'YG-%') g
      ON g.n = (s.n % ${GROUPS}) + 1`);
}, 120_000);

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-504: oylik invoice generatsiyasi masshtabda (BR-2)', () => {
  it(`${STUDENTS} oʻquvchi — ${BUDGET_MS / 1000} s ichida, qayta ishga tushsa dublikat yoʻq`, async () => {
    const started = performance.now();
    await gen.generateMonthlyInvoices('2026-12');
    const elapsed = performance.now() - started;
    console.info(`[T-504] ${STUDENTS} oʻquvchi: ${Math.round(elapsed)} ms`);
    expect(elapsed).toBeLessThan(BUDGET_MS);

    const count = async () =>
      Number(
        (
          await db.execute<{ n: string }>(
            sql`SELECT count(*) AS n FROM invoices WHERE period = '2026-12'`,
          )
        )[0]!.n,
      );
    expect(await count()).toBe(STUDENTS);
    await gen.generateMonthlyInvoices('2026-12');
    expect(await count()).toBe(STUDENTS);
  }, 180_000);
});
