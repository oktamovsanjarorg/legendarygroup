import { type BotStudentPhoneLinkResult } from '@lg/contracts';
import { closeDb, createDb, type Database, seed, students } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { TEST_ENV } from '../../test/env.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let adminToken: string;
const baseTg = BigInt(Date.now()) * 10n + 7n;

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

const createStudent = async (payload: object) =>
  (
    await t.app.inject({
      method: 'POST',
      url: '/api/students',
      payload,
      headers: { authorization: `Bearer ${adminToken}` },
    })
  ).json<{ id: string }>().id;

const linkByPhone = async (telegramId: bigint, phone: string) =>
  (
    await t.app.inject({
      method: 'POST',
      url: '/internal/student/link-by-phone',
      headers: { 'x-internal-token': TEST_ENV.INTERNAL_API_TOKEN },
      payload: { telegramId: String(telegramId), phone },
    })
  ).json<BotStudentPhoneLinkResult>().result;

describe('T-221: oʻquvchi faqat oʻz raqami bilan (kodsiz) bogʻlanadi', () => {
  it('oʻz raqami → linked, qayta → already_linked, boshqa Telegram → in_use', async () => {
    const id = await createStudent({ fullName: 'Raqamli Oʻquvchi', phone: '+998935551101' });
    expect(await linkByPhone(baseTg + 1n, '998935551101')).toBe('linked');
    const [s] = await db.select().from(students).where(eq(students.id, id));
    expect(s?.userId).not.toBeNull();
    expect(await linkByPhone(baseTg + 1n, '+998935551101')).toBe('already_linked');
    expect(await linkByPhone(baseTg + 2n, '+998935551101')).toBe('in_use');
  });

  it('ota-ona raqami oʻquvchi sifatida ulanmaydi → not_found', async () => {
    await createStudent({
      fullName: 'Ota Raqami',
      guardians: [{ fullName: 'Ota', phone: '+998935551102', relation: 'father' }],
    });
    expect(await linkByPhone(baseTg + 3n, '+998935551102')).toBe('not_found');
  });

  it('bir raqam ikki oʻquvchida → kim ekani nomaʼlum, not_found (kod bilan)', async () => {
    await createStudent({ fullName: 'Aka', phone: '+998935551103' });
    await createStudent({ fullName: 'Uka', phone: '+998935551103' });
    expect(await linkByPhone(baseTg + 4n, '+998935551103')).toBe('not_found');
  });

  it('notoʻgʻri token → 401', async () => {
    const res = await t.app.inject({
      method: 'POST',
      url: '/internal/student/link-by-phone',
      headers: { 'x-internal-token': 'wrong' },
      payload: { telegramId: '1', phone: '+998935551101' },
    });
    expect([401, 403]).toContain(res.statusCode);
  });
});
