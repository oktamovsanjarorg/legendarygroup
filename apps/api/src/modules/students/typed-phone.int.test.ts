import type { BotGuardianInviteAcceptResult, GuardianInviteResult } from '@lg/contracts';
import { closeDb, createDb, type Database, guardians, seed, users } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokensForAllRoles } from '../../test/role-tokens.js';
import { TEST_ENV } from '../../test/env.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

/** T-223 (Q-130): qoʻlda yozilgan raqam — havola bilan, lekin birovning akkauntini ochmaydi. */
let t: TestApp;
let db: Database;
let admin: string;
let kidId: string;
const tg = BigInt(Date.now()) * 10n + 9n;

const internal = (url: string, payload: object) =>
  t.app.inject({
    method: 'POST',
    url: `/internal/${url}`,
    headers: { 'x-internal-token': TEST_ENV.INTERNAL_API_TOKEN },
    payload,
  });

async function createStudent(payload: object): Promise<string> {
  const res = await t.app.inject({
    method: 'POST',
    url: '/api/students',
    payload,
    headers: { authorization: `Bearer ${admin}` },
  });
  return res.json<{ id: string }>().id;
}

async function invite(studentId = kidId): Promise<string> {
  const res = await t.app.inject({
    method: 'POST',
    url: `/api/students/${studentId}/guardian-invite`,
    headers: { authorization: `Bearer ${admin}` },
  });
  return new URL(res.json<GuardianInviteResult>().url).searchParams.get('start')!.slice(3);
}

const typed = async (phone: string, telegramId: bigint, studentId = kidId) =>
  (
    await internal('guardian-invite/accept', {
      token: await invite(studentId),
      phone,
      fullName: 'Yozgan Ota',
      telegramId: String(telegramId),
      phoneVerified: false,
    })
  ).json<BotGuardianInviteAcceptResult>().result;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  admin = (await tokensForAllRoles(t, db)).get('admin')!;
  kidId = await createStudent({
    fullName: 'Yozma Bola',
    phone: '+998933330001',
    guardians: [{ fullName: 'Eski Ona', phone: '+998933330002', relation: 'mother' }],
  });
  await createStudent({
    fullName: 'Begona Bola',
    guardians: [{ fullName: 'Begona Ota', phone: '+998933330003', relation: 'father' }],
  });
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-223: havola + yozilgan raqam', () => {
  it('yangi raqam → linked', async () => {
    expect(await typed('+998933330010', tg + 1n)).toBe('linked');
  });

  it('shu farzandning ulanmagan ota-onasi raqami → linked', async () => {
    expect(await typed('+998933330002', tg + 2n)).toBe('linked');
    const [g] = await db.select().from(guardians).where(eq(guardians.phone, '+998933330002'));
    const [u] = await db.select().from(users).where(eq(users.id, g!.userId!));
    expect(u?.telegramId).toBe(tg + 2n);
  });

  it('boshqa farzandning ota-onasi raqami → phone_taken, hech narsa oʻzgarmaydi', async () => {
    expect(await typed('+998933330003', tg + 3n)).toBe('phone_taken');
    const [g] = await db.select().from(guardians).where(eq(guardians.phone, '+998933330003'));
    expect(g?.userId).toBeNull();
  });

  it('xodim raqami (Telegramsiz ham) → phone_taken', async () => {
    const staffId = await createUserWithRole(db, 'teacher', '+998933330004');
    expect(await typed('+998933330004', tg + 4n)).toBe('phone_taken');
    const [u] = await db.select().from(users).where(eq(users.id, staffId));
    expect(u?.telegramId).toBeNull();
  });

  it('boshqa Telegramga ulangan ota-ona raqami → phone_taken', async () => {
    // 2-testda +998933330002 tg+2 ga ulandi
    expect(await typed('+998933330002', tg + 5n)).toBe('phone_taken');
  });
});

describe('T-223: havolasiz yozilgan raqam — faqat admin soʻrovi', () => {
  it('bazadagi ota-ona raqami ham avtomatik ulanmaydi → request_created', async () => {
    const res = await internal('guardian/request', {
      telegramId: String(tg + 6n),
      phone: '+998933330003',
      fullName: 'Kimdir',
    });
    expect(res.json<{ result: string }>().result).toBe('request_created');
    const [g] = await db.select().from(guardians).where(eq(guardians.phone, '+998933330003'));
    expect(g?.userId).toBeNull();
    const again = await internal('guardian/request', {
      telegramId: String(tg + 6n),
      phone: '+998933330003',
      fullName: 'Kimdir',
    });
    expect(again.json<{ result: string }>().result).toBe('pending_approval');
  });
});
