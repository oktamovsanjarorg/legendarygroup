import type { BotGuardianInviteAcceptResult, GuardianInviteResult, RoleCode } from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  createDb,
  type Database,
  guardianInvites,
  guardians,
  seed,
  studentGuardians,
  students,
  users,
} from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { TEST_ENV } from '../../test/env.js';
import { joinOnBot } from '../../test/link-student.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let teacherToken: string;
let studentToken: string;
let ownId: string;
let otherId: string;
const tg = BigInt(Date.now()) * 10n + 3n;

const api = (url: string, token: string, payload?: object) =>
  t.app.inject({
    method: 'POST',
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const internal = (url: string, payload: object) =>
  t.app.inject({
    method: 'POST',
    url: `/internal/guardian-invite/${url}`,
    headers: { 'x-internal-token': TEST_ENV.INTERNAL_API_TOKEN },
    payload,
  });
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;
const tokenOf = (url: string) => new URL(url).searchParams.get('start')!.slice(3);

async function invite(token: string, studentId = ownId): Promise<string> {
  const res = await api(`students/${studentId}/guardian-invite`, token);
  expect(res.statusCode).toBe(201);
  const body = res.json<GuardianInviteResult>();
  expect(body.url).toMatch(/^https:\/\/t\.me\/legendary_test_bot\?start=gi_[\w-]{32}$/);
  return tokenOf(body.url);
}

const accept = async (token: string, phone: string, telegramId = tg) =>
  (
    await internal('accept', {
      token,
      phone,
      fullName: 'Taklif Ota',
      telegramId: String(telegramId),
    })
  ).json<BotGuardianInviteAcceptResult>();

/** Ulangan oʻquvchi akkauntining raqami (Telegram'niki). */
const setAccountPhone = (phone: string) =>
  db
    .update(users)
    .set({ phone })
    .where(eq(users.telegramId, tg + 100n));

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const admin = tokens.get('admin')!;
  const teacherId = await createUserWithRole(db, 'teacher');
  teacherToken = await tokenFor(t, db, teacherId, 'teacher');
  const courseId = idOf(
    await api('courses', admin, {
      name: 'Taklif',
      defaultMonthlyPrice: '1',
      lessonDurationMin: 60,
    }),
  );
  const roomId = idOf(await api('rooms', admin, { name: 'Xona T', capacity: 10 }));
  const groupId = idOf(
    await api('groups', admin, {
      courseId,
      roomId,
      name: 'INV-1',
      maxStudents: 10,
      startDate: '2026-11-01',
      monthlyPrice: '1',
      gradingConfig: { scale: '0_5', kinds: ['homework'] },
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
  ownId = idOf(await api('students', admin, { fullName: 'Taklif Bola', phone: '+998932220001' }));
  otherId = idOf(await api('students', admin, { fullName: 'Begona Bola', phone: '+998932220002' }));
  await api('enrollments', admin, { studentId: ownId, groupId, startDate: '2026-11-01' });
  const linked = await joinOnBot(t, tg + 100n, 'Taklif Bola', '+998932220001');
  expect(linked.result).toBe('linked');
  const [s] = await db.select().from(students).where(eq(students.id, ownId));
  studentToken = await tokenFor(t, db, s!.userId!, 'student');
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-222: havolani kim yarata oladi (scope)', () => {
  it('admin, direktor — istalgan oʻquvchi', async () => {
    await invite(tokens.get('admin')!, otherId);
    await invite(tokens.get('director')!, otherId);
  });

  it('ustoz — faqat oʻz guruhidagi oʻquvchi; begona → 404', async () => {
    await invite(teacherToken, ownId);
    const res = await api(`students/${otherId}/guardian-invite`, teacherToken);
    expect(res.statusCode).toBe(404);
  });

  it('oʻquvchi — faqat oʻzi; boshqa oʻquvchi → 404', async () => {
    await invite(studentToken, ownId);
    expect((await api(`students/${otherId}/guardian-invite`, studentToken)).statusCode).toBe(404);
  });

  it('tokensiz → 401', async () => {
    const res = await t.app.inject({
      method: 'POST',
      url: `/api/students/${ownId}/guardian-invite`,
    });
    expect(res.statusCode).toBe(401);
  });

  it('ichki endpoint notoʻgʻri token bilan → rad', async () => {
    const res = await t.app.inject({
      method: 'POST',
      url: '/internal/guardian-invite/peek',
      headers: { 'x-internal-token': 'wrong' },
      payload: { token: 'a'.repeat(32) },
    });
    expect([401, 403]).toContain(res.statusCode);
  });
});

describe('T-222: ota-ona havola orqali ulanadi', () => {
  it('peek → farzand ismi; qabul → yangi ota-ona, bogʻlanish, guardian roli, audit', async () => {
    const token = await invite(studentToken);
    const peek = (await internal('peek', { token })).json<{
      result: string;
      studentName: string;
    }>();
    expect(peek).toEqual({ result: 'valid', studentName: 'Taklif Bola' });

    const res = await accept(token, '998932220099');
    expect(res).toEqual({ result: 'linked', studentName: 'Taklif Bola' });
    const [g] = await db.select().from(guardians).where(eq(guardians.phone, '+998932220099'));
    const [link] = await db
      .select()
      .from(studentGuardians)
      .where(and(eq(studentGuardians.studentId, ownId), eq(studentGuardians.guardianId, g!.id)));
    expect(link?.isPrimary).toBe(true);
    const [u] = await db.select().from(users).where(eq(users.id, g!.userId!));
    expect(u?.telegramId).toBe(tg);
    const [inv] = await db
      .select()
      .from(guardianInvites)
      .where(eq(guardianInvites.usedGuardianId, g!.id));
    expect(inv?.usedAt).not.toBeNull();
    const audits = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, 'guardian_invite.accepted'));
    expect(audits.length).toBeGreaterThan(0);

    // Bir martalik: ikkinchi marta — invalid
    expect((await accept(token, '+998932220098', tg + 1n)).result).toBe('invalid');
    expect((await internal('peek', { token })).json<{ result: string }>().result).toBe('invalid');
  });

  it('shu ota-ona yangi havolani ochsa — already_linked, havola sarflanmaydi', async () => {
    const token = await invite(tokens.get('admin')!);
    expect((await accept(token, '+998932220099')).result).toBe('already_linked');
    expect((await accept(token, '+998932220097', tg + 2n)).result).toBe('linked');
  });

  it('botga ulangan oʻquvchining oʻz raqami → own_phone', async () => {
    const token = await invite(tokens.get('admin')!);
    expect((await accept(token, '+998932220001', tg + 3n)).result).toBe('own_phone');
  });

  it('T-632 (BR-52): oʻquvchi oʻz Telegramidan, kartadagidan boshqa raqam bilan → own_phone', async () => {
    const token = await invite(studentToken);
    // Prod'dagi holat: akkaunt raqami — Telegram'niki, kartadagi raqam — boshqa
    await setAccountPhone('+998932220077');
    expect((await accept(token, '+998932220077', tg + 100n)).result).toBe('own_phone');
    // Kartada raqam yoʻq
    await db.update(students).set({ phone: null }).where(eq(students.id, ownId));
    expect((await accept(token, '+998932220077', tg + 100n)).result).toBe('own_phone');
    await db.update(students).set({ phone: '+998932220001' }).where(eq(students.id, ownId));
    expect(
      await db.select().from(guardians).where(eq(guardians.phone, '+998932220077')),
    ).toHaveLength(0);
    // Havola sarflanmaydi — haqiqiy ota-ona ulanadi
    expect((await accept(token, '+998932220079', tg + 6n)).result).toBe('linked');
  });

  it('T-632: oʻquvchi ota-onasining raqamini ulashsa ham oʻziga ota-ona boʻlmaydi', async () => {
    const phone = '+998932220078';
    await setAccountPhone(phone);
    const [g] = await db.insert(guardians).values({ fullName: 'Ona', phone }).returning();
    await db
      .insert(studentGuardians)
      .values({ studentId: ownId, guardianId: g!.id, relation: 'mother', isPrimary: false });
    const res = await t.app.inject({
      method: 'POST',
      url: '/internal/guardian/contact',
      headers: { 'x-internal-token': TEST_ENV.INTERNAL_API_TOKEN },
      payload: { telegramId: String(tg + 100n), phone, fullName: 'Taklif Bola' },
    });
    expect(res.json<{ result: string }>().result).toBe('own_phone');
    const [after] = await db.select().from(guardians).where(eq(guardians.id, g!.id));
    expect(after?.userId).toBeNull();
  });

  it('T-231: botga ulanmagan oʻquvchiga ota-ona raqami yozilgan → ota-ona ulanadi', async () => {
    const kidId = idOf(
      await api('students', tokens.get('admin')!, {
        fullName: 'Oila Bola',
        phone: '+998932220055',
      }),
    );
    const r = await t.app.inject({
      method: 'POST',
      url: `/api/students/${kidId}/guardian-invite`,
      headers: { authorization: `Bearer ${tokens.get('admin')!}` },
    });
    const token = tokenOf(r.json<{ url: string }>().url);
    expect((await accept(token, '+998932220055', tg + 4n)).result).toBe('linked');
  });

  it('muddati oʻtgan havola → invalid', async () => {
    const token = await invite(tokens.get('admin')!);
    await db
      .update(guardianInvites)
      .set({ expiresAt: new Date('2020-01-01T00:00:00Z') })
      .where(eq(guardianInvites.studentId, ownId));
    expect((await accept(token, '+998932220096', tg + 4n)).result).toBe('invalid');
  });

  it('xodim raqami, boshqa Telegram → conflict, hech narsa yozilmaydi', async () => {
    const phone = '+998932220095';
    const staffId = await createUserWithRole(db, 'admin', phone);
    await db
      .update(users)
      .set({ telegramId: tg + 50n })
      .where(eq(users.id, staffId));
    const token = await invite(tokens.get('admin')!, otherId);
    expect((await accept(token, phone, tg + 5n)).result).toBe('conflict');
    expect(await db.select().from(guardians).where(eq(guardians.phone, phone))).toHaveLength(0);
    expect((await internal('peek', { token })).json<{ result: string }>().result).toBe('valid');
  });
});
