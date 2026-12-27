import type { AttemptView, RoleCode, SaveAttemptResponse } from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  createDb,
  type Database,
  seed,
  students,
  testAttempts,
  testResults,
  tests,
} from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { linkParentOnBot } from '../../test/parent-link.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { attachPaper } from '../../test/test-paper.js';
import { AttemptsService } from './attempts.service.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let admin: string;
let teacher: string;
let pupil: string;
let outsider: string;
let pupilId: string;
let groupId: string;

type Method = 'GET' | 'POST' | 'PUT';
const call = (method: Method, url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;

/** Ochilgan 5 savollik test, kalit `abcda`. */
async function openTest(settings: object = { timeLimitMin: 30 }, open = true): Promise<string> {
  const id = idOf(
    await call('POST', 'tests/online', teacher, {
      groupId,
      title: 'Mock',
      date: '2026-12-13',
      questionCount: 5,
      settings,
    }),
  );
  await call('PUT', `tests/${id}/key`, teacher, { text: 'abcda' });
  await attachPaper(db, id);
  if (open) expect((await call('POST', `tests/${id}/open`, teacher)).statusCode).toBe(201);
  return id;
}

const start = async (id: string, token = pupil) =>
  call('POST', `tests/${id}/attempt`, token).then((r) => r.json<AttemptView>());
const save = (id: string, clientSeq: number, answers: Record<string, string | null>) =>
  call('PUT', `tests/${id}/attempt/answers`, pupil, { clientSeq, answers });
const attemptOf = async (testId: string) =>
  (await db.select().from(testAttempts).where(eq(testAttempts.testId, testId)))[0]!;
const resultOf = async (testId: string) =>
  (await db.select().from(testResults).where(eq(testResults.testId, testId)))[0];
const pastDeadline = (testId: string) =>
  db
    .update(testAttempts)
    .set({ deadlineAt: new Date(Date.now() - 60_000) })
    .where(eq(testAttempts.testId, testId));

async function studentUser(fullName: string, phone: string, enroll: boolean): Promise<string> {
  const studentId = idOf(await call('POST', 'students', admin, { fullName, phone }));
  if (enroll)
    await call('POST', 'enrollments', admin, { studentId, groupId, startDate: '2026-11-01' });
  const userId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId }).where(eq(students.id, studentId));
  await linkParentOnBot(db, studentId);
  if (enroll) pupilId = studentId;
  return tokenFor(t, db, userId, 'student');
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  admin = tokens.get('admin')!;
  const teacherId = await createUserWithRole(db, 'teacher');
  teacher = await tokenFor(t, db, teacherId, 'teacher');
  const courseId = idOf(
    await call('POST', 'courses', admin, {
      name: 'Fizika',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    }),
  );
  const roomId = idOf(await call('POST', 'rooms', admin, { name: 'Xona 9', capacity: 20 }));
  groupId = idOf(
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'PHYS-ONLINE-01',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
  pupil = await studentUser('Test Oʻquvchi', '+998931230001', true);
  outsider = await studentUser('Begona Oʻquvchi', '+998931230002', false);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-273 urinish — boshlash (BR-45)', () => {
  it('faqat oʻz guruhidagi oʻquvchi: ota-ona/ustoz 403, boshqa guruh 404; ochilmagan test 409', async () => {
    const id = await openTest();
    expect((await call('POST', `tests/${id}/attempt`, tokens.get('guardian')!)).statusCode).toBe(
      403,
    );
    expect((await call('POST', `tests/${id}/attempt`, teacher)).statusCode).toBe(403);
    expect((await call('POST', `tests/${id}/attempt`, outsider)).statusCode).toBe(404);
    const draft = await openTest({}, false);
    const res = await call('POST', `tests/${draft}/attempt`, pupil);
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ code: 'TEST_NOT_OPEN' });
  });

  it('bir urinish: qayta bosilsa oʻsha urinish, vaqt qayta boshlanmaydi; kalit qaytmaydi', async () => {
    const id = await openTest();
    const a = await start(id);
    expect(a).toMatchObject({ status: 'started', questionCount: 5, answers: {}, score: null });
    const minutes = (Date.parse(a.deadlineAt!) - Date.parse(a.startedAt)) / 60_000;
    expect(minutes).toBe(30);
    const again = await start(id);
    expect(again).toMatchObject({ id: a.id, startedAt: a.startedAt, deadlineAt: a.deadlineAt });
    const raw = (await call('GET', `tests/${id}/attempt`, pupil)).body;
    expect(raw).not.toContain('expected');
    expect(raw).not.toContain('"t":"choice"');
  });
});

describe('T-273 avtosaqlash (client_seq)', () => {
  it('eski yoki takroriy client_seq hech narsani oʻzgartirmaydi; yoʻq savol 400', async () => {
    const id = await openTest();
    await start(id);
    expect((await save(id, 2, { '1': 'a', '2': 'c' })).json<SaveAttemptResponse>()).toMatchObject({
      saved: true,
      clientSeq: 2,
    });
    expect((await save(id, 2, { '1': 'd' })).json()).toMatchObject({ saved: false, clientSeq: 2 });
    expect((await save(id, 1, { '1': 'd' })).json()).toMatchObject({ saved: false });
    await save(id, 3, { '2': null, '3': 'c' });
    const bad = await save(id, 4, { '9': 'a' });
    expect(bad.statusCode).toBe(400);
    expect(bad.json()).toMatchObject({ code: 'ANSWERS_INVALID', details: ['9-savol yoʻq (1–5).'] });
    expect(await attemptOf(id)).toMatchObject({ clientSeq: 3, answers: { '1': 'a', '3': 'c' } });
  });

  it('parallel saqlashlar: eng katta client_seq qoladi', async () => {
    const id = await openTest();
    await start(id);
    await Promise.all(
      [5, 3, 4, 1, 2].map((seq) => save(id, seq, { '1': String.fromCharCode(96 + seq) })),
    );
    const row = await attemptOf(id);
    expect(row.clientSeq).toBe(5);
  });
});

describe('T-273 topshirish → test_results (FR-TST-4)', () => {
  it('baholaydi, natija yoziladi, qayta bosish — oʻsha natija, keyin saqlash 409', async () => {
    const id = await openTest();
    await start(id);
    await save(id, 1, { '1': 'a', '2': 'b' });
    const res = await call('POST', `tests/${id}/attempt/submit`, pupil, {
      clientSeq: 2,
      answers: { '3': 'c', '4': 'a' },
    });
    expect(res.statusCode).toBe(201);
    const done = res.json<AttemptView>();
    expect(done).toMatchObject({ status: 'submitted', deadlineAt: null });
    expect(done.score).toMatchObject({ rawMilli: '3000', maxMilli: '5000', correct: 3, wrong: 1 });
    expect(await resultOf(id)).toMatchObject({ studentId: pupilId, score: 3, scoreMilli: 3000n });
    const again = await call('POST', `tests/${id}/attempt/submit`, pupil, {
      clientSeq: 9,
      answers: { '5': 'a' },
    });
    expect(again.json<AttemptView>()).toMatchObject({ submittedAt: done.submittedAt });
    expect((await resultOf(id))?.version).toBe(1);
    expect((await save(id, 10, { '5': 'a' })).json()).toMatchObject({ code: 'ATTEMPT_CLOSED' });
    const audit = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'test.attempt.submit'), eq(auditLogs.entityId, id)));
    expect(audit).toHaveLength(1);
  });

  it('parallel topshirish: bitta natija (version 1), bitta audit', async () => {
    const id = await openTest();
    await start(id);
    await Promise.all([1, 2, 3].map(() => call('POST', `tests/${id}/attempt/submit`, pupil, {})));
    const rows = await db.select().from(testResults).where(eq(testResults.testId, id));
    expect(rows.map((r) => r.version)).toEqual([1]);
    const audit = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'test.attempt.submit'), eq(auditLogs.entityId, id)));
    expect(audit).toHaveLength(1);
  });
});

describe('T-273 muddat (BR-45): kech javob rad, urinish oʻz-oʻzidan yopiladi', () => {
  it('muddatdan keyin saqlash 409, urinish oldingi javoblar bilan yopiladi', async () => {
    const id = await openTest();
    await start(id);
    await save(id, 1, { '1': 'a' });
    await pastDeadline(id);
    const late = await save(id, 2, { '2': 'b' });
    expect(late.statusCode).toBe(409);
    expect(late.json()).toMatchObject({ code: 'ATTEMPT_CLOSED' });
    expect(await attemptOf(id)).toMatchObject({ status: 'expired', answers: { '1': 'a' } });
    expect(await resultOf(id)).toMatchObject({ score: 1 });
  });

  it('kech topshirish: yangi javoblar olinmaydi, holat expired', async () => {
    const id = await openTest();
    await start(id);
    await pastDeadline(id);
    const res = await call('POST', `tests/${id}/attempt/submit`, pupil, {
      clientSeq: 1,
      answers: { '1': 'a', '2': 'b' },
    });
    expect(res.json<AttemptView>()).toMatchObject({ status: 'expired', answers: {} });
    expect(await resultOf(id)).toMatchObject({ score: 0 });
  });

  it('sweeper: muddati oʻtgan va ustoz yopgan testdagi urinishlar yopiladi; qayta ishga tushirish xavfsiz', async () => {
    const byDeadline = await openTest();
    const byClose = await openTest({});
    await start(byDeadline);
    await start(byClose);
    await save(byClose, 1, { '1': 'a', '5': 'a' });
    await pastDeadline(byDeadline);
    await db
      .update(tests)
      .set({ settings: { opensAt: '2026-12-01T00:00:00Z', closesAt: '2026-12-01T01:00:00Z' } })
      .where(eq(tests.id, byClose));
    const sweeper = t.app.get(AttemptsService);
    expect(await sweeper.sweep()).toBeGreaterThanOrEqual(2);
    expect(await attemptOf(byDeadline)).toMatchObject({ status: 'expired' });
    const closed = await attemptOf(byClose);
    expect(closed.status).toBe('expired');
    expect(closed.submittedAt).toEqual(new Date('2026-12-01T01:00:00Z'));
    expect(await resultOf(byClose)).toMatchObject({ score: 2 });
    expect(await sweeper.sweep()).toBe(0);
    expect((await resultOf(byClose))?.version).toBe(1);
  });
});
