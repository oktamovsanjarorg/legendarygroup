import type { GuardianHome, GuardianTestResult, RoleCode } from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  guardians,
  seed,
  studentGuardians,
  students,
  users,
} from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { attachPaper } from '../../test/test-paper.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let admin: string;
let teacher: string;
let parent: string;
let parentId: string;
let groupId: string;
let childId: string;
let otherId: string;
let mockId: string;
const pupils: string[] = [];

type Method = 'GET' | 'POST' | 'PUT';
const call = (method: Method, url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;
const home = (studentId: string, token = parent) =>
  call('GET', `guardian/home?studentId=${studentId}`, token);

async function enrolledStudent(fullName: string, phone: string): Promise<string> {
  const id = idOf(await call('POST', 'students', admin, { fullName, phone }));
  await call('POST', 'enrollments', admin, { studentId: id, groupId, startDate: '2026-11-01' });
  return id;
}

/** Oʻquvchi sifatida kirib, `answers` bilan topshiradi (kalit `abcda`). */
async function submit(testId: string, studentId: string, answers: string) {
  const userId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId }).where(eq(students.id, studentId));
  const token = await tokenFor(t, db, userId, 'student');
  pupils.push(token);
  await call('POST', `tests/${testId}/attempt`, token);
  const map = Object.fromEntries([...answers].map((a, i) => [String(i + 1), a]));
  await call('POST', `tests/${testId}/attempt/submit`, token, { clientSeq: 1, answers: map });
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
      name: 'Kimyo',
      defaultMonthlyPrice: '400000',
      lessonDurationMin: 90,
    }),
  );
  const roomId = idOf(await call('POST', 'rooms', admin, { name: 'Xona 4', capacity: 20 }));
  groupId = idOf(
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'CHEM-HOME-01',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '400000',
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
  childId = await enrolledStudent('Farzand Biri', '+998931240301');
  otherId = await enrolledStudent('Begona Bola', '+998931240302');
  parentId = await createUserWithRole(db, 'guardian', '+998931240399');
  // Botga ulangan — markaz javobi yetib boradi (aks holda CHAT_UNREACHABLE)
  await db.update(users).set({ telegramId: 777_260_001n }).where(eq(users.id, parentId));
  const [g] = await db
    .insert(guardians)
    .values({ fullName: 'Ota Test', phone: '+998931240399', userId: parentId })
    .returning();
  await db
    .insert(studentGuardians)
    .values({ studentId: childId, guardianId: g!.id, relation: 'father', isPrimary: true });
  parent = await tokenFor(t, db, parentId, 'guardian');
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-260 GET /guardian/home (MG-01)', () => {
  it('oxirgi onlayn test — foiz va guruh oʻrtachasi; Diqqat kartasida «yangi natija» va qarz', async () => {
    const testId = (mockId = idOf(
      await call('POST', 'tests/online', teacher, {
        groupId,
        title: 'Kimyo mock',
        date: '2026-12-13',
        questionCount: 5,
        settings: { timeLimitMin: 30 },
      }),
    ));
    await call('PUT', `tests/${testId}/key`, teacher, { text: 'abcda' });
    await attachPaper(db, testId);
    await call('POST', `tests/${testId}/open`, teacher);
    const gen = await call('POST', 'billing/invoices/generate', tokens.get('director')!, {
      period: '2026-12',
    });
    expect(gen.statusCode).toBeLessThan(300);
    await submit(testId, childId, 'abcda');
    await submit(testId, otherId, 'abxxx');

    const res = await home(childId);
    expect(res.statusCode).toBe(200);
    const body = res.json<GuardianHome>();
    expect(body.lastTest).toMatchObject({
      testId,
      title: 'Kimyo mock',
      percent: 100,
      groupAverage: 70,
    });
    const kinds = body.attention.map((a) => a.kind);
    expect(kinds).toContain('new_result');
    // Dekabr hisobi toʻlanmagan (BR-20) — qarz bandi birinchi
    expect(body.attention[0]).toMatchObject({ kind: 'debt' });
  });

  it('markaz javobi — ota-ona yozgach xodim javob bersa', async () => {
    expect((await call('POST', 'chat/me/messages', parent, { text: 'Savol bor' })).statusCode).toBe(
      200,
    );
    const sent = await call('POST', `chat/threads/${parentId}/messages`, admin, { text: 'Javob' });
    expect(sent.statusCode).toBe(200);
    const body = (await home(childId)).json<GuardianHome>();
    expect(body.attention.at(-1)).toMatchObject({ kind: 'center_reply', text: 'Javob' });
  });

  it('ustoz (moliya ruxsatisiz) — qarz bandi yoʻq; xodim koʻrinishida markaz javobi yoʻq', async () => {
    const res = await home(childId, teacher);
    expect(res.statusCode).toBe(200);
    const kinds = res.json<GuardianHome>().attention.map((a) => a.kind);
    expect(kinds).not.toContain('debt');
    expect(kinds).not.toContain('center_reply');
  });

  it('forbidden: begona farzand — 404, oʻquvchi roli — 403, studentId yoʻq — 400', async () => {
    expect((await home(otherId)).statusCode).toBe(404);
    expect((await home(childId, pupils[0]!)).statusCode).toBe(403);
    expect((await call('GET', 'guardian/home', parent)).statusCode).toBe(400);
  });
});

describe('T-261 GET /guardian/tests/:testId (MG-03)', () => {
  const detail = (token = parent, studentId = childId, testId = mockId) =>
    call('GET', `guardian/tests/${testId}?studentId=${studentId}`, token);

  it('ball, toʻgʻri/xato/boʻsh, boʻlimlar, guruh oʻrtachasi; ochiq testda «eng qiyin» yoʻq; oʻrin yoʻq (Q-42)', async () => {
    const res = await detail();
    expect(res.statusCode).toBe(200);
    const r = res.json<GuardianTestResult>();
    expect(r).toMatchObject({
      title: 'Kimyo mock',
      percent: 100,
      correct: 5,
      wrong: 0,
      blank: 0,
      groupAverage: 70,
      participants: 2,
      closed: false,
      hardest: [],
    });
    expect(r.sections.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(r)).not.toMatch(/rank|place|oʻrin/u);
  });

  it('test yopilgach — eng koʻp xato qilingan savollar va farzandning holati (kalitsiz)', async () => {
    expect((await call('POST', `tests/${mockId}/close`, teacher)).statusCode).toBe(201);
    const r = (await detail()).json<GuardianTestResult>();
    expect(r.closed).toBe(true);
    expect(r.hardest.slice(0, 3)).toEqual([
      { q: 3, correctPct: 50, state: 'correct' },
      { q: 4, correctPct: 50, state: 'correct' },
      { q: 5, correctPct: 50, state: 'correct' },
    ]);
    expect(JSON.stringify(r)).not.toContain('expected');
  });

  it('forbidden: begona farzand — 404, oʻquvchi — 403, topshirilmagan test — 404', async () => {
    expect((await detail(parent, otherId)).statusCode).toBe(404);
    expect((await detail(pupils[0]!)).statusCode).toBe(403);
    const fake = '00000000-0000-4000-8000-000000000000';
    expect((await detail(parent, childId, fake)).statusCode).toBe(404);
  });
});
