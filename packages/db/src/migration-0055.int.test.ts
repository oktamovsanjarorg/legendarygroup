import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadRootEnv } from './env.js';
import { createTempDb, type TempDb } from './testing.js';

/**
 * T-271 F9 onlayn test (expand): eski testlar `offline` bo'lib qoladi va o'zgarishsiz ishlaydi; yangi jadvallar
 * cheklovlari bazada ham ushlanadi (bir test — bir urinish, onlayn testda savollar soni majburiy).
 */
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
    INSERT INTO users (id, full_name, phone) VALUES (uuidv7(), 'Ustoz', ${`+99890${Date.now() % 10_000_000}`})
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

describe('T-271 migratsiya 0055: onlayn test (expand)', () => {
  it('eski usulda yaratilgan test — offline, percent, key_version 1', async () => {
    const f = await fixture();
    const [t] = await sql`
      INSERT INTO tests (id, branch_id, group_id, title, date, max_score, created_by)
      VALUES (uuidv7(), ${BRANCH}, ${f.groupId}, 'Eski', '2026-12-01', 40, ${f.userId})
      RETURNING mode, scale, question_count, key_version, settings, online_sections`;
    expect(t).toEqual({
      mode: 'offline',
      scale: 'percent',
      question_count: null,
      key_version: 1,
      settings: {},
      online_sections: [],
    });
  });

  it('onlayn testda savollar soni majburiy va 1..200; urinish — bitta', async () => {
    const f = await fixture();
    const insert = (qc: number | null) => sql`
      INSERT INTO tests (id, branch_id, group_id, title, date, max_score, created_by, mode, question_count, scale)
      VALUES (uuidv7(), ${BRANCH}, ${f.groupId}, 'Onlayn', '2026-12-01', 189, ${f.userId}, 'online', ${qc}, 'dtm189')
      RETURNING id`;
    await expect(insert(null)).rejects.toThrow(/tests_online_question_count_check/);
    await expect(insert(201)).rejects.toThrow(/tests_question_count_check/);
    const [t] = await insert(90);

    await sql`INSERT INTO test_answer_keys (test_id, q, expected) VALUES (${t!.id}, 1, ${sql.json({ t: 'choice', v: 'a' })})`;
    await expect(
      sql`INSERT INTO test_answer_keys (test_id, q, expected) VALUES (${t!.id}, 0, '{}')`,
    ).rejects.toThrow(/test_answer_keys_q_check/);

    const attempt = () => sql`
      INSERT INTO test_attempts (id, test_id, student_id) VALUES (uuidv7(), ${t!.id}, ${f.studentId})`;
    await attempt();
    await expect(attempt()).rejects.toThrow(/test_attempts_test_student_idx/);
    await expect(
      sql`UPDATE test_attempts SET status = 'submitted' WHERE test_id = ${t!.id}`,
    ).rejects.toThrow(/test_attempts_submitted_check/);
    await sql`UPDATE test_attempts SET status = 'submitted', submitted_at = now() WHERE test_id = ${t!.id}`;

    await sql`
      INSERT INTO test_results (id, test_id, student_id, score, score_milli)
      VALUES (uuidv7(), ${t!.id}, ${f.studentId}, 93, 93100)`;
    await sql`DELETE FROM tests WHERE id = ${t!.id}`;
    const [left] = await sql`
      SELECT (SELECT count(*)::int FROM test_answer_keys WHERE test_id = ${t!.id}) keys,
             (SELECT count(*)::int FROM test_attempts WHERE test_id = ${t!.id}) attempts`;
    expect(left).toEqual({ keys: 0, attempts: 0 });
  });
});
