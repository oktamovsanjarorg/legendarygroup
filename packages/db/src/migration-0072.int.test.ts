import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadRootEnv } from './env.js';
import { createTempDb, type TempDb } from './testing.js';

/** T-560 migratsiya 0072 (expand): yozishmadagi 📎 — `chat_messages.file_id`, `file_name`. */
let tmp: TempDb;
let sql: postgres.Sql;
let owner: string;

beforeAll(async () => {
  loadRootEnv();
  tmp = await createTempDb();
  sql = postgres(tmp.url, { max: 1, onnotice: () => undefined });
  const [u] = await sql<{ id: string }[]>`
    INSERT INTO users (id, full_name, phone) VALUES (uuidv7(), 'Ota', '+998901112233') RETURNING id`;
  owner = u!.id;
  await sql`INSERT INTO chat_threads (user_id, last_message_at) VALUES (${owner}, now())`;
});

afterAll(async () => {
  await sql.end();
  await tmp.drop();
});

const message = (over: { text?: string; fileId?: string }) => sql<{ id: string }[]>`
  INSERT INTO chat_messages (id, thread_user_id, direction, author_id, text, file_id, file_name, channel)
  VALUES (uuidv7(), ${owner}, 'in', ${owner}, ${over.text ?? null}, ${over.fileId ?? null},
    ${over.fileId ? 'vazifa.pdf' : null}, 'app') RETURNING id`;

const file = async () => {
  const [f] = await sql<{ id: string }[]>`
    INSERT INTO files (id, s3_key, mime, size, sha256, uploaded_by, purpose)
    VALUES (uuidv7(), ${`files/${Math.random()}`}, 'application/pdf', 10, ${'a'.repeat(64)}, ${owner}, 'chat')
    RETURNING id`;
  return f!.id;
};

describe('T-560 migratsiya 0072: yozishmaga biriktirilgan fayl', () => {
  it('oldingi kod yozgan matnli xabar avvalgidek; izohsiz fayl ham yoziladi', async () => {
    await expect(message({ text: 'Salom' })).resolves.toHaveLength(1);
    await expect(message({ fileId: await file() })).resolves.toHaveLength(1);
  });

  it('matnsiz va faylsiz xabar yozilmaydi; biriktirilgan fayl oʻchirilmaydi', async () => {
    await expect(message({})).rejects.toThrow(/chat_messages_content_check/);
    const id = await file();
    await message({ fileId: id });
    await expect(sql`DELETE FROM files WHERE id = ${id}`).rejects.toThrow(/file_id/);
  });

  it('BR-47: xabar oʻzgarmasligi saqlangan', async () => {
    const [m] = await message({ fileId: await file() });
    await expect(
      sql`UPDATE chat_messages SET file_name = 'x' WHERE id = ${m!.id}`,
    ).rejects.toThrow();
  });
});
