import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadRootEnv } from './env.js';
import { createTempDb, type TempDb } from './testing.js';

/** T-541 (BR-53) migratsiya 0069–0070: tugagan testlar eski Rasch hisobida, ochiq va yangilari — hozirgisida. */
let tmp: TempDb;
let sql: postgres.Sql;
let userId: string;
const BRANCH = '01900000-0000-7000-8000-000000000001';

beforeAll(async () => {
  loadRootEnv();
  tmp = await createTempDb();
  sql = postgres(tmp.url, { max: 1, onnotice: () => undefined });
  const [u] = await sql<{ id: string }[]>`
    INSERT INTO users (id, full_name, phone) VALUES (uuidv7(), 'Ustoz', '+998900000070') RETURNING id`;
  userId = u!.id;
});

afterAll(async () => {
  await sql.end();
  await tmp.drop();
});

const add = async (mode: string, status: string, closesAt: string | null) => {
  const [t] = await sql<{ id: string; rasch_version: number }[]>`
    INSERT INTO tests (id, branch_id, title, date, max_score, created_by, mode, status, question_count, settings)
    VALUES (uuidv7(), ${BRANCH}, 'Test', '2026-12-26', 40, ${userId}, ${mode}, ${status}, 40,
      ${sql.json(closesAt ? { closesAt } : {})})
    RETURNING id, rasch_version`;
  expect(t!.rasch_version).toBe(2);
  return t!.id;
};

describe('T-541 BR-53 migratsiya 0070', () => {
  it('eʼlon qilingan va yopilgan onlayn test — 1; ochiq, qoralama va oddiy test — 2', async () => {
    const old = [
      await add('online', 'published', null),
      await add('online', 'draft', '2020-01-01T00:00:00.000Z'),
    ];
    const current = [
      await add('online', 'draft', null),
      await add('online', 'draft', '2999-01-01T00:00:00.000Z'),
      await add('offline', 'published', null),
    ];
    const file = resolve(import.meta.dirname, '../drizzle/0070_rasch_version_backfill.sql');
    await sql.unsafe(readFileSync(file, 'utf8'));
    const rows = await sql<{ id: string; rasch_version: number }[]>`
      SELECT id, rasch_version FROM tests`;
    const version = new Map(rows.map((r) => [r.id, r.rasch_version]));
    expect(old.map((id) => version.get(id))).toEqual([1, 1]);
    expect(current.map((id) => version.get(id))).toEqual([2, 2, 2]);
  });
});
