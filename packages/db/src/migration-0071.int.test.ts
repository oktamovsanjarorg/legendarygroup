import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadRootEnv } from './env.js';
import { createTempDb, type TempDb } from './testing.js';

/** T-558 migratsiya 0071 (expand): `join_invites` va `student_join_requests.invite_id`. */
let tmp: TempDb;
let sql: postgres.Sql;
let user: string;
let group: string;
let student: string;

const one = async (q: Promise<postgres.RowList<postgres.Row[]>>) => (await q)[0]!['id'] as string;
const invite = (v: { kind: string; studentId?: string; groupId?: string; hash: string }) =>
  one(sql`
    INSERT INTO join_invites (id, kind, student_id, group_id, token_hash, created_by, expires_at)
    VALUES (uuidv7(), ${v.kind}, ${v.studentId ?? null}, ${v.groupId ?? null}, ${v.hash}, ${user}, now())
    RETURNING id`);

beforeAll(async () => {
  loadRootEnv();
  tmp = await createTempDb();
  sql = postgres(tmp.url, { max: 1, onnotice: () => undefined });
  user = await one(
    sql`INSERT INTO users (id, full_name, phone) VALUES (uuidv7(), 'Ustoz', '+998901112233') RETURNING id`,
  );
  const course = await one(sql`
    INSERT INTO courses (id, name, default_monthly_price, lesson_duration_min)
    VALUES (uuidv7(), 'Kurs', 500000, 90) RETURNING id`);
  group = await one(sql`
    INSERT INTO groups (id, course_id, name, monthly_price, max_students, start_date, status, grading_config)
    VALUES (uuidv7(), ${course}, 'G', 500000, 20, '2026-11-01', 'active', '{}') RETURNING id`);
  student = await one(
    sql`INSERT INTO students (id, full_name, search_name) VALUES (uuidv7(), 'Ali Vali', 'ali vali') RETURNING id`,
  );
});

afterAll(async () => {
  await sql.end();
  await tmp.drop();
});

describe('T-558 migratsiya 0071: join_invites', () => {
  it('oldingi kod: soʻrov `invite_id`siz yoziladi', async () => {
    const [r] = await sql`
      INSERT INTO student_join_requests (id, telegram_id, full_name, phone, phone_verified)
      VALUES (uuidv7(), 1, 'Ali', '+998901112234', true) RETURNING invite_id`;
    expect(r).toEqual({ invite_id: null });
  });

  it('turi va egasi mos boʻlishi shart; token takrorlanmaydi', async () => {
    await invite({ kind: 'student', studentId: student, hash: 'a' });
    await expect(invite({ kind: 'student', groupId: group, hash: 'b' })).rejects.toThrow(/target/);
    await expect(
      invite({ kind: 'group', groupId: group, studentId: student, hash: 'b' }),
    ).rejects.toThrow(/target/);
    await expect(invite({ kind: 'guardian', studentId: student, hash: 'b' })).rejects.toThrow();
    await expect(invite({ kind: 'student', studentId: student, hash: 'a' })).rejects.toThrow(
      /token_hash/,
    );
  });

  it('guruhda bitta amaldagi havola; oʻchirilsa — yangisi mumkin', async () => {
    const first = await invite({ kind: 'group', groupId: group, hash: 'g1' });
    await expect(invite({ kind: 'group', groupId: group, hash: 'g2' })).rejects.toThrow(/active/);
    await sql`UPDATE join_invites SET disabled_at = now() WHERE id = ${first}`;
    await invite({ kind: 'group', groupId: group, hash: 'g2' });
  });

  it('oʻquvchi oʻchirilsa havola ham oʻchadi, soʻrov qoladi', async () => {
    const id = await invite({ kind: 'student', studentId: student, hash: 'c' });
    await sql`
      INSERT INTO student_join_requests (id, telegram_id, full_name, phone, phone_verified, invite_id)
      VALUES (uuidv7(), 2, 'Vali', '+998901112235', true, ${id})`;
    await sql`DELETE FROM students WHERE id = ${student}`;
    const rows = await sql`SELECT invite_id FROM student_join_requests WHERE telegram_id = 2`;
    expect([...rows]).toEqual([{ invite_id: null }]);
  });
});
