import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadRootEnv } from './env.js';
import { createTempDb, type TempDb } from './testing.js';

/** T-535 migratsiya 0067 (expand): `test_targets`, boʻsh `tests.group_id`, oldingi kod yozgan testlar. */
let tmp: TempDb;
let sql: postgres.Sql;
const BRANCH = '01900000-0000-7000-8000-000000000001';

beforeAll(async () => {
  loadRootEnv();
  tmp = await createTempDb();
  sql = postgres(tmp.url, { max: 1, onnotice: () => undefined });
});

afterAll(async () => {
  await sql.end();
  await tmp.drop();
});

async function fixture() {
  const [u] = await sql<{ id: string }[]>`
    INSERT INTO users (id, full_name, phone) VALUES (uuidv7(), 'Ustoz', ${`+99890${Math.floor(Math.random() * 1e7)}`})
    RETURNING id`;
  const [c] = await sql<{ id: string }[]>`
    INSERT INTO courses (id, name, default_monthly_price, lesson_duration_min)
    VALUES (uuidv7(), ${`Kurs ${Math.random()}`}, 500000, 90) RETURNING id`;
  const [g] = await sql<{ id: string }[]>`
    INSERT INTO groups (id, course_id, name, monthly_price, max_students, start_date, status, grading_config)
    VALUES (uuidv7(), ${c!.id}, ${`G ${Math.random()}`}, 500000, 20, '2026-11-01', 'active', '{}')
    RETURNING id`;
  const [s] = await sql<{ id: string }[]>`
    INSERT INTO students (id, full_name, search_name) VALUES (uuidv7(), 'Ali Vali', 'ali vali') RETURNING id`;
  return { userId: u!.id, groupId: g!.id, studentId: s!.id };
}

const insertTest = async (userId: string, groupId: string | null) => {
  const [t] = await sql<{ id: string }[]>`
    INSERT INTO tests (id, branch_id, group_id, title, date, max_score, created_by)
    VALUES (uuidv7(), ${BRANCH}, ${groupId}, 'Test', '2026-12-26', 40, ${userId}) RETURNING id`;
  return t!.id;
};
const targets = (testId: string) =>
  sql`SELECT group_id, student_id FROM test_targets WHERE test_id = ${testId}`;

describe('T-535 migratsiya 0067: test_targets', () => {
  it('oldingi kod (faqat group_id) yozgan test — targets qatori oʻzi qoʻshiladi', async () => {
    const f = await fixture();
    const id = await insertTest(f.userId, f.groupId);
    expect(await targets(id)).toEqual([{ group_id: f.groupId, student_id: null }]);
  });

  it('guruhsiz test yoziladi («hozircha hech kim»); target yoʻq', async () => {
    const f = await fixture();
    expect(await targets(await insertTest(f.userId, null))).toEqual([]);
  });

  it('migratsiyadan oldingi testlar koʻchiriladi; koʻchirish qayta ishlasa takrorlanmaydi', async () => {
    const f = await fixture();
    const id = await insertTest(f.userId, f.groupId);
    await sql`DELETE FROM test_targets WHERE test_id = ${id}`;
    const file = readFileSync(resolve(import.meta.dirname, '../drizzle/0067_test_targets.sql'));
    const backfill = file
      .toString()
      .split('--> statement-breakpoint')
      .find((x) => x.includes('SELECT uuidv7(), t."id"'));
    await sql.unsafe(backfill!);
    await sql.unsafe(backfill!);
    expect(await targets(id)).toEqual([{ group_id: f.groupId, student_id: null }]);
  });

  it('aynan bittasi: guruh yoki oʻquvchi; takror yoʻq; test oʻchsa birga oʻchadi', async () => {
    const f = await fixture();
    const id = await insertTest(f.userId, null);
    const add = (g: string | null, s: string | null) =>
      sql`INSERT INTO test_targets (id, test_id, group_id, student_id) VALUES (uuidv7(), ${id}, ${g}, ${s})`;
    await expect(add(null, null)).rejects.toThrow(/test_targets_one_check/);
    await expect(add(f.groupId, f.studentId)).rejects.toThrow(/test_targets_one_check/);
    await add(f.groupId, null);
    await add(null, f.studentId);
    await expect(add(f.groupId, null)).rejects.toThrow(/test_targets_test_group_idx/);
    await expect(add(null, f.studentId)).rejects.toThrow(/test_targets_test_student_idx/);
    await sql`DELETE FROM tests WHERE id = ${id}`;
    expect(await targets(id)).toEqual([]);
  });

  it('ilova roli (lg_app) yangi jadvalga yoza oladi — trigger ham shu huquq bilan ishlaydi', async () => {
    const [r] = await sql`
      SELECT has_table_privilege('lg_app', 'test_targets', 'INSERT') ins,
             has_table_privilege('lg_app', 'test_targets', 'DELETE') del`;
    expect(r).toEqual({ ins: true, del: true });
  });
});
