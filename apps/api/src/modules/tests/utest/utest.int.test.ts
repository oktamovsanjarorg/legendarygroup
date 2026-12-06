import type { LinkUtestTestResponse, RoleCode, UtestSyncResult } from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  notifications,
  createDb,
  type Database,
  seed,
  students,
  testResults,
  users,
} from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../../test/test-app.js';
import { startFakeUtest, utestBody, type FakeUtest } from './fake-utest.test-util.js';
import { UtestSyncCron } from './utest.cron.js';

/** T-197, ADR 0010, Q-128: utest testini ulash va natijalarni sinxronlash. */
let t: TestApp;
let db: Database;
let fake: FakeUtest;
let tokens: Map<RoleCode, string>;
let teacherId: string;
let teacher: string;
let groupId: string;
let s1: string;
let s2: string;
let linkedId: string;

const TEACHER_TG = 7001;
const call = (method: 'GET' | 'POST', url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });

const setUtest = (
  attempts: Parameters<typeof utestBody>[1],
  visible = true,
  code = 'DTM001',
  owner = TEACHER_TG,
) => fake.tests.set(code, { owner, body: utestBody(code, attempts, visible) });

const ATTEMPTS = [
  { telegramId: 5001, name: 'Anvarov Temur', rawScore: 30.5, math: 24.8 },
  { telegramId: 5002, name: 'Saidova Nilufar', rawScore: 12, math: 9 },
  { telegramId: 5009, name: 'Begona Bola', rawScore: 40, math: 31 },
];

async function linkStudent(adminToken: string, fullName: string, tg: number | null) {
  const res = await call('POST', 'students', adminToken, {
    fullName,
    guardians: [
      {
        fullName: `Ota ${fullName}`,
        phone: `+9989012${String(tg ?? 0).padStart(5, '0')}`,
        relation: 'father',
      },
    ],
  });
  const id = res.json<{ id: string }>().id;
  if (tg !== null) {
    const userId = await createUserWithRole(db, 'student');
    await db
      .update(users)
      .set({ telegramId: BigInt(tg) })
      .where(eq(users.id, userId));
    await db.update(students).set({ userId }).where(eq(students.id, id));
  }
  return id;
}

beforeAll(async () => {
  fake = await startFakeUtest();
  t = await createRealTestApp([], { UTEST_API_URL: fake.url, UTEST_API_KEY: fake.key });
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const admin = tokens.get('admin')!;

  teacherId = await createUserWithRole(db, 'teacher');
  await db
    .update(users)
    .set({ telegramId: BigInt(TEACHER_TG) })
    .where(eq(users.id, teacherId));
  teacher = await tokenFor(t, db, teacherId, 'teacher');

  const courseId = (
    await call('POST', 'courses', admin, {
      name: 'Matematika',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    })
  ).json<{ id: string }>().id;
  const roomId = (await call('POST', 'rooms', admin, { name: 'X-1', capacity: 20 })).json<{
    id: string;
  }>().id;
  groupId = (
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'DTM-01',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    })
  ).json<{ id: string }>().id;

  s1 = await linkStudent(admin, 'Anvarov Temur', 5001);
  s2 = await linkStudent(admin, 'Saidova Nilufar', 5002);
  const unlinked = await linkStudent(admin, 'Ulanmagan Oʻquvchi', null);
  await linkStudent(admin, 'Begona Bola', 5009); // guruhda emas
  for (const studentId of [s1, s2, unlinked])
    await call('POST', 'enrollments', admin, { studentId, groupId, startDate: '2026-11-01' });
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
  await fake.close();
});

const link = (token: string, code = 'DTM001') =>
  call('POST', 'tests/utest', token, { groupId, code: code.toLowerCase(), date: '2026-11-20' });

describe('T-197: utest testini ulash (ADR 0010)', () => {
  it('forbidden: ota-ona, oʻquvchi — 403; begona guruh ustozi — 404', async () => {
    setUtest(ATTEMPTS);
    expect((await link(tokens.get('guardian')!)).statusCode).toBe(403);
    expect((await link(tokens.get('student')!)).statusCode).toBe(403);
    expect((await link(tokens.get('teacher')!)).statusCode).toBe(404);
  });

  it('Q-128: Telegram’ga ulanmagan xodim — 409 NO_TELEGRAM', async () => {
    const res = await link(tokens.get('admin')!);
    expect(res.statusCode).toBe(409);
    expect(res.json<{ code: string }>().code).toBe('NO_TELEGRAM');
  });

  it('Q-128: begona ustozning utest testi — 404 UTEST_TEST_NOT_FOUND', async () => {
    setUtest(ATTEMPTS, true, 'ALIEN1', 9999);
    const res = await link(teacher, 'ALIEN1');
    expect(res.statusCode).toBe(404);
    expect(res.json<{ code: string }>().code).toBe('UTEST_TEST_NOT_FOUND');
  });

  it('BR-34: ulaydi — maks. ceil, ball yaxlitlanadi, Telegram ID boʻyicha moslaydi', async () => {
    setUtest(ATTEMPTS);
    const res = await link(teacher);
    expect(res.statusCode).toBe(201);
    const body = res.json<LinkUtestTestResponse>();
    linkedId = body.test.id;
    expect(body.test).toMatchObject({
      source: 'utest',
      externalCode: 'DTM001',
      externalLink: 'https://t.me/Utestappbot?startapp=DTM001',
      maxScore: 42,
      date: '2026-11-20',
      sections: [
        { name: 'Matematika', maxScore: 31 },
        { name: '11–15-savollar', maxScore: 11 },
      ],
    });
    expect(body.sync).toMatchObject({ imported: 2, updated: 0, hidden: false });
    expect(body.sync.unmatched).toEqual([{ name: 'Begona Bola' }]);

    // T-199: havola botga ulangan ikki oʻquvchining oʻziga (ulanmagan va begona — yoʻq).
    expect(body.notified).toBe(2);
    const sent = await db
      .select()
      .from(notifications)
      .where(eq(notifications.type, 'test_assigned'));
    expect(sent).toHaveLength(2);
    expect(sent[0]?.payload).toMatchObject({
      testTitle: 'DTM sinov — 1-blok',
      groupName: 'DTM-01',
      actionUrl: 'https://t.me/Utestappbot?startapp=DTM001',
    });

    const rows = await db.select().from(testResults).where(eq(testResults.testId, linkedId));
    const r1 = rows.find((r) => r.studentId === s1)!;
    expect(r1.score).toBe(31); // 30.5 → 31
    expect(r1.sectionScores).toEqual([
      { sectionName: 'Matematika', score: 25 },
      { sectionName: '11–15-savollar', score: 6 },
    ]);
    const audit = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, linkedId), eq(auditLogs.action, 'test.utest_link')));
    expect(audit).toHaveLength(1);
  });

  it('Q-128: bir guruhga ikki marta — 409 UTEST_ALREADY_LINKED', async () => {
    const res = await link(teacher);
    expect(res.statusCode).toBe(409);
    expect(res.json<{ code: string }>().code).toBe('UTEST_ALREADY_LINKED');
  });
});

describe('T-197: natijalarni sinxronlash', () => {
  const sync = (token = teacher, id = linkedId) =>
    call('POST', `tests/${id}/utest-sync`, token, {});

  it('idempotent: oʻzgarmagan natija yozilmaydi (version oshmaydi)', async () => {
    const res = await sync();
    expect(res.statusCode).toBe(201);
    expect(res.json<UtestSyncResult>()).toMatchObject({ imported: 0, updated: 0, unchanged: 2 });
    const rows = await db.select().from(testResults).where(eq(testResults.testId, linkedId));
    expect(rows.every((r) => r.version === 1)).toBe(true);
  });

  it('forbidden: ota-ona 403, begona ustoz 404', async () => {
    expect((await sync(tokens.get('guardian')!)).statusCode).toBe(403);
    expect((await sync(tokens.get('teacher')!)).statusCode).toBe(404);
  });

  it('utest’da kalit tuzatilsa — yangilanadi', async () => {
    setUtest([{ ...ATTEMPTS[1]!, rawScore: 20, math: 15 }, ATTEMPTS[0]!]);
    const res = await sync(tokens.get('admin')!);
    expect(res.json<UtestSyncResult>()).toMatchObject({ imported: 0, updated: 1, unchanged: 1 });
    const [r2] = await db
      .select()
      .from(testResults)
      .where(and(eq(testResults.testId, linkedId), eq(testResults.studentId, s2)));
    expect(r2).toMatchObject({ score: 20, version: 2 });
  });

  it('cron: oʻzgarishni oʻzi olib keladi, qayta ishga tushirish xavfsiz', async () => {
    setUtest([{ ...ATTEMPTS[1]!, rawScore: 21, math: 15 }, ATTEMPTS[0]!]);
    const cron = t.app.get(UtestSyncCron);
    expect(await cron.run()).toBe(1);
    expect(await cron.run()).toBe(0);
  });

  it('natija utest’da hali yopiq — import qilinmaydi', async () => {
    setUtest([{ ...ATTEMPTS[0]!, rawScore: 1, math: 1 }], false);
    expect((await sync()).json<UtestSyncResult>()).toMatchObject({ hidden: true, updated: 0 });
    const [r1] = await db
      .select()
      .from(testResults)
      .where(and(eq(testResults.testId, linkedId), eq(testResults.studentId, s1)));
    expect(r1?.score).toBe(31);
  });

  it('utest ishlamasa — 502 UTEST_UNAVAILABLE', async () => {
    fake.down = true;
    const res = await sync();
    fake.down = false;
    expect(res.statusCode).toBe(502);
    expect(res.json<{ code: string }>().code).toBe('UTEST_UNAVAILABLE');
  });

  it('qoʻlda yaratilgan test — 409 UTEST_NOT_LINKED', async () => {
    const manual = await call('POST', 'tests', teacher, {
      groupId,
      title: 'Qoʻlda',
      date: '2026-11-21',
      maxScore: 10,
    });
    const res = await sync(teacher, manual.json<{ id: string }>().id);
    expect(res.statusCode).toBe(409);
    expect(res.json<{ code: string }>().code).toBe('UTEST_NOT_LINKED');
  });

  it('eʼlondan keyin sinxron yoʻq — 400 TEST_ALREADY_PUBLISHED', async () => {
    setUtest(ATTEMPTS);
    expect((await call('POST', `tests/${linkedId}/publish`, teacher, {})).statusCode).toBe(201);
    const res = await sync();
    expect(res.statusCode).toBe(400);
    expect(res.json<{ code: string }>().code).toBe('TEST_ALREADY_PUBLISHED');
  });
});
