import { closeDb, createDb, type Database, seed, students, users } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { joinOnBot } from '../../test/link-student.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let adminToken: string;
const baseTg = BigInt(Date.now()) * 10n;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  adminToken = (await tokensForAllRoles(t, db)).get('admin')!;
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

const call = (url: string, payload?: object) =>
  t.app.inject({
    method: 'POST',
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${adminToken}` },
  });

const newStudent = async (fullName: string, phone: string) =>
  (await call('students', { fullName, phone })).json<{ id: string }>().id;

describe('T-126 review: oʻquvchi oqimi mavjud akkauntning Telegram bogʻlanishini almashtirmaydi', () => {
  it('telefoni mos, lekin boshqa Telegramʼga bogʻlangan foydalanuvchi → in_use, telegram_id oʻzgarmaydi', async () => {
    const phone = '+998909990011';
    const staffTg = baseTg + 1n;
    const [staff] = await db
      .insert(users)
      .values({ fullName: 'Ustoz Ota', phone, telegramId: staffTg, status: 'active' })
      .returning();
    const sId = await newStudent('Ustoz Farzandi', phone);

    expect((await joinOnBot(t, baseTg + 2n, 'Ustoz Farzandi', phone)).result).toBe('in_use');

    const [after] = await db.select().from(users).where(eq(users.id, staff!.id));
    expect(after?.telegramId).toBe(staffTg);
    const [s] = await db.select().from(students).where(eq(students.id, sId));
    expect(s?.userId).toBeNull();
  });

  it('telefoni mos, Telegramʼsiz foydalanuvchi → bogʻlanadi', async () => {
    const phone = '+998909990033';
    const [u] = await db
      .insert(users)
      .values({ fullName: 'Eski Akkaunt', phone, status: 'active' })
      .returning();
    await newStudent('Akkauntli Bola', phone);
    const tg = baseTg + 3n;
    expect((await joinOnBot(t, tg, 'Akkauntli Bola', phone)).result).toBe('linked');
    const [after] = await db.select().from(users).where(eq(users.id, u!.id));
    expect(after?.telegramId).toBe(tg);
  });

  it('oʻquvchi boshqa Telegramga bogʻlangan → in_use; oʻsha Telegram qayta → already_linked', async () => {
    const phone = '+998909990044';
    await newStudent('Ikki Telegram', phone);
    const tg = baseTg + 4n;
    expect((await joinOnBot(t, tg, 'Ikki Telegram', phone)).result).toBe('linked');
    expect((await joinOnBot(t, baseTg + 5n, 'Ikki Telegram', phone)).result).toBe('in_use');
    expect((await joinOnBot(t, tg, 'Ikki Telegram', phone)).result).toBe('already_linked');
  });

  it('ichki endpoint notoʻgʻri token bilan → rad', async () => {
    const res = await t.app.inject({
      method: 'POST',
      url: '/internal/join',
      headers: { 'x-internal-token': 'wrong' },
      payload: {
        telegramId: '1',
        fullName: 'Ali Vali',
        phone: '+998909990044',
        phoneVerified: true,
      },
    });
    expect([401, 403]).toContain(res.statusCode);
  });
});
