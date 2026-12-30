import { closeDb, createDb, type Database, guardians, notifications, seed, users } from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TEST_ENV } from '../../../test/env.js';
import { createUserWithRole } from '../../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../../test/test-app.js';
import { TelegramOutbox } from '../../telegram/index.js';

let t: TestApp;
let db: Database;
let adminId: string;
const TG = BigInt(Date.now()) * 10n + 7n;
const ADMIN_TG = TG + 1000n;
const TEACHER_TG = TG + 2000n;

const internal = (url: string, payload: object) =>
  t.app.inject({
    method: 'POST',
    url: `/internal/join${url}`,
    headers: { 'x-internal-token': TEST_ENV.INTERNAL_API_TOKEN },
    payload,
  });
const submit = (tg: bigint, fullName: string, phone: string) =>
  internal('', { telegramId: String(tg), fullName, phone, phoneVerified: false });
const press = (tg: bigint, data: string) => internal('/decide', { telegramId: String(tg), data });

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  adminId = await createUserWithRole(db, 'admin');
  const teacherId = await createUserWithRole(db, 'director');
  await db.update(users).set({ telegramId: ADMIN_TG }).where(eq(users.id, adminId));
  await db.update(users).set({ telegramId: TEACHER_TG }).where(eq(users.id, teacherId));
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('«Begona» va tungi karta (Sanjar, 30.12)', () => {
  const rejectOf = async (name: string) => {
    const cards = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, adminId), eq(notifications.type, 'staff_task')));
    const payload = cards.find((c) => c.title?.includes(name))!.payload as {
      actions: { text: string; data: string }[][];
    };
    return payload.actions.flat().find((b) => b.text === '🚫 Begona')!.data;
  };

  it('«Yangi oʻquvchi» kartasi tunda ovozsiz: navbatda `silentAtNight`, kutmaydi', async () => {
    const add = vi.spyOn(t.app.get(TelegramOutbox), 'enqueue');
    await submit(TG + 95n, 'Tungi Odam', '+998934440195');
    const sent = add.mock.calls.filter((c) => c[0].chatId === String(ADMIN_TG));
    expect(sent.at(-1)?.[0].silentAtNight).toBe(true);
    expect(sent.at(-1)?.[1]?.delayMs).toBe(0);
    add.mockRestore();
  });

  it('rad etilgan odamga soʻrov boshiga bir marta yoziladi', async () => {
    await submit(TG + 96n, 'Rad Etilgan', '+998934440196');
    const data = await rejectOf('Rad Etilgan');
    const add = vi.spyOn(t.app.get(TelegramOutbox), 'enqueue').mockResolvedValue('job');
    await press(TEACHER_TG, data);
    await press(ADMIN_TG, data);
    const toPerson = add.mock.calls.filter((c) => c[0].chatId === String(TG + 96n));
    expect(toPerson).toHaveLength(1);
    expect(toPerson[0]?.[0].payload['text']).toBe(
      'Ustoz sizni roʻyxatidan topa olmadi. Ism va raqamingizni tekshirib, /start orqali qayta yuboring yoki ustozingizga ayting.',
    );
    expect(toPerson[0]?.[1]?.dedupeKey).toMatch(/^join-rejected:/);
    add.mockRestore();
  });

  it('shu Telegram allaqachon ulangan (eskirgan soʻrov) — rad xabari bormaydi', async () => {
    await submit(TG + 97n, 'Eski Sorov', '+998934440197');
    const data = await rejectOf('Eski Sorov');
    const userId = await createUserWithRole(db, 'guardian', '+998934440297');
    await db
      .update(users)
      .set({ telegramId: TG + 97n })
      .where(eq(users.id, userId));
    await db.insert(guardians).values({ fullName: 'Eski Sorov', phone: '+998934440297', userId });
    const add = vi.spyOn(t.app.get(TelegramOutbox), 'enqueue').mockResolvedValue('job');
    await press(TEACHER_TG, data);
    expect(add.mock.calls.filter((c) => c[0].chatId === String(TG + 97n))).toHaveLength(0);
    add.mockRestore();
  });
});
