import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { closeDb, createDb, type Database } from './client.js';
import { anonymizeDatabase } from './anonymize.js';
import { loadRootEnv } from './env.js';
import { createTempDb, type TempDb } from './testing.js';

/** T-018: erkin matn va audit diff'lari ham staging'ga PII bilan tushmasligi kerak. */
let tmp: TempDb;
let sql: postgres.Sql;
let db: Database;

beforeAll(async () => {
  loadRootEnv();
  tmp = await createTempDb();
  sql = postgres(tmp.url, { max: 1, onnotice: () => undefined });
  db = createDb(tmp.url, { max: 1 });
});

afterAll(async () => {
  await closeDb(db);
  await sql.end();
  await tmp.drop();
});

describe('T-018: anonimlashtirish — audit va erkin matn', () => {
  it("audit diff'lari, IP va user-agent tozalanadi; o'zgarmaslik trigger'i qayta yoqiladi", async () => {
    await sql`
      INSERT INTO audit_logs (id, action, entity, before, after, ip, user_agent)
      VALUES (uuidv7(), 'student.update', 'student', ${sql.json({ phone: '+998901112233' })},
              ${sql.json({ fullName: 'Haqiqiy Ism' })}, '10.1.2.3', 'Mozilla')`;

    await anonymizeDatabase(db, 'x'.repeat(32));

    const rows = await sql`SELECT before, after, ip, user_agent FROM audit_logs`;
    expect(JSON.stringify(rows)).not.toContain('+998901112233');
    expect(JSON.stringify(rows)).not.toContain('Haqiqiy');
    expect(rows.every((r) => r.ip === null && r.user_agent === null)).toBe(true);
    await expect(sql`UPDATE audit_logs SET action = 'x'`).rejects.toThrow();
  });
});
