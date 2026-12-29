import type { RoleCode, StudentDetail } from '@lg/contracts';
import { readFileSync } from 'node:fs';
import { auditLogs, closeDb, createDb, type Database, seed, students, users } from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { joinOnBot } from '../../test/link-student.js';
import { linkParentOnBot } from '../../test/parent-link.js';
import { tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { TEST_ENV } from '../../test/env.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let adminToken: string;
const today = formatDateToYmd(new Date());
const baseTg = BigInt(Date.now());
const tgId = (offset: number) => baseTg + BigInt(offset);

const internalHeaders = {
  'content-type': 'application/json',
  'x-internal-token': TEST_ENV.INTERNAL_API_TOKEN,
};

const call = (method: 'GET' | 'POST', url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  adminToken = tokens.get('admin')!;
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

const newStudent = async (fullName: string, phone: string) =>
  (await call('POST', 'students', adminToken, { fullName, phone })).json<StudentDetail>().id;
const userOf = async (id: string) =>
  (await db.select({ userId: students.userId }).from(students).where(eq(students.id, id)))[0]
    ?.userId;

describe('Oʻquvchining Telegrami: raqam bilan ulanadi, xodim uzadi (T-126 D6, T-229)', () => {
  it('raqami bazadagiga mos → kodsiz ulanadi, karta va audit yangilanadi', async () => {
    const id = await newStudent('Anvar Aliyev', '+998901112233');
    const res = await joinOnBot(t, tgId(1), 'Anvar Aliyev', '+998901112233');
    expect(res).toMatchObject({ result: 'linked', fullName: 'Anvar Aliyev' });
    const detail = (await call('GET', `students/${id}`, adminToken)).json<StudentDetail>();
    expect(detail.telegramLinked).toBe(true);
    const logs = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'student.telegram_linked'), eq(auditLogs.entityId, id)));
    expect(logs).toHaveLength(1);
  });

  it('uzilsa token darhol yaroqsiz; oʻz raqamini ulashsa boshqa Telegramdan qayta ulanadi', async () => {
    const phone = '+998901112244';
    const id = await newStudent('Qayta Ulanadi', phone);
    await joinOnBot(t, tgId(2), 'Qayta Ulanadi', phone);
    const token = await tokenFor(t, db, (await userOf(id))!, 'student');
    expect((await call('GET', `students/${id}`, token)).statusCode).toBe(200);

    const unlink = await call('POST', `students/${id}/telegram-unlink`, adminToken);
    expect(unlink.statusCode).toBe(200);
    expect((await call('GET', `students/${id}`, token)).statusCode).toBe(401);
    expect(await userOf(id)).toBeNull();

    expect((await joinOnBot(t, tgId(3), 'Qayta Ulanadi', phone)).result).toBe('linked');
    expect(await userOf(id)).not.toBeNull();
  });

  it('arxivdagi oʻquvchi raqami bilan ulanmaydi — soʻrov xodimga ketadi', async () => {
    const id = await newStudent('Arxiv Bola', '+998905556677');
    await call('POST', `students/${id}/archive`, adminToken);
    expect((await joinOnBot(t, tgId(6), 'Arxiv Bola', '+998905556677')).result).toBe('pending');
    expect(await userOf(id)).toBeNull();
  });

  it('oʻquvchi arxivlanganda ham Telegramdan uziladi (D6)', async () => {
    const id = await newStudent('Arxiv Uzish', '+998906667788');
    await joinOnBot(t, tgId(7), 'Arxiv Uzish', '+998906667788');
    const userId = (await userOf(id))!;
    const token = await tokenFor(t, db, userId, 'student');
    expect((await call('GET', `students/${id}`, token)).statusCode).toBe(200);

    await call('POST', `students/${id}/archive`, adminToken);

    expect((await call('GET', `students/${id}`, token)).statusCode).toBe(401);
    // T-237: bot ham ishlamaydi — Telegram uzilgan, holat «roʻyxatda yoʻq»
    const [u] = await db.select().from(users).where(eq(users.id, userId));
    expect(u?.telegramId).toBeNull();
    const st = await t.app.inject({
      method: 'POST',
      url: '/internal/guardian/status',
      headers: internalHeaders,
      payload: { telegramId: String(tgId(7)) },
    });
    expect(st.json<{ status: string }>().status).toBe('not_registered');
  });

  it('T-237 migratsiya 0053: rolsiz akkauntning qolib ketgan Telegrami uziladi (idempotent)', async () => {
    const [u] = await db
      .insert(users)
      .values({
        fullName: 'Eski Oʻquvchi',
        phone: '+998906660053',
        telegramId: 906_660_053n,
        status: 'active',
      })
      .returning();
    const file = new URL(
      '../../../../../packages/db/drizzle/0053_release_roleless_telegram.sql',
      import.meta.url,
    );
    const migration = readFileSync(file, 'utf8');
    await db.execute(sql.raw(migration));
    await db.execute(sql.raw(migration));
    const [after] = await db.select().from(users).where(eq(users.id, u!.id));
    expect(after?.telegramId).toBeNull();
    const logs = await db.select().from(auditLogs).where(eq(auditLogs.entityId, u!.id));
    expect(logs.map((l) => l.action)).toEqual(['user.telegram_released']);
  });

  it('Forbidden: oʻquvchi begona oʻquvchini, toʻlovlarni va xodim endpointlarini ololmaydi', async () => {
    const createRes = await call('POST', 'students', adminToken, {
      fullName: 'Begona Oʻquvchi',
      phone: '+998907779900',
    });
    const foreignId = createRes.json<StudentDetail>().id;

    const createOwn = await call('POST', 'students', adminToken, {
      fullName: 'Mening Oʻquvchim',
      phone: '+998908889911',
    });
    const ownId = createOwn.json<StudentDetail>().id;
    await joinOnBot(t, tgId(8), 'Mening Oʻquvchim', '+998908889911');
    const studentToken = await tokenFor(t, db, (await userOf(ownId))!, 'student');

    expect((await call('GET', `students/${foreignId}`, studentToken)).statusCode).toBe(404);
    expect((await call('GET', 'billing/debtors', studentToken)).statusCode).toBe(403);
    expect((await call('GET', 'staff', studentToken)).statusCode).toBe(403);
    expect((await call('POST', 'students', studentToken, { fullName: 'X' })).statusCode).toBe(403);
    expect((await call('POST', `students/${ownId}/telegram-unlink`, studentToken)).statusCode).toBe(
      403,
    );

    expect((await call('GET', `students/${ownId}`, studentToken)).statusCode).toBe(200);
    expect(
      (
        await call(
          'GET',
          `students/${ownId}/lessons?from=${today}&to=${addDays(today, 10)}`,
          studentToken,
        )
      ).statusCode,
    ).toBe(200);
    expect(
      (await call('GET', `attendance/history?studentId=${ownId}`, studentToken)).statusCode,
    ).toBe(200);
    // BR-52: test natijalari — ota-onasi ulangach
    expect((await call('GET', `tests/student/${ownId}`, studentToken)).statusCode).toBe(403);
    await linkParentOnBot(db, ownId);
    expect((await call('GET', `tests/student/${ownId}`, studentToken)).statusCode).toBe(200);
  });
});
