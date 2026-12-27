import type { RoleCode, TestRaschView } from '@lg/contracts';
import { closeDb, createDb, type Database, seed, students } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { linkParentOnBot } from '../../test/parent-link.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { attachPaper } from '../../test/test-paper.js';

let t: TestApp;
let db: Database;
let admin: string;
let teacher: string;
let otherTeacher: string;
let groupId: string;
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

async function pupil(i: number): Promise<string> {
  const studentId = idOf(
    await call('POST', 'students', admin, {
      fullName: `Rasch Oʻquvchi ${i}`,
      phone: `+9989312404${String(i).padStart(2, '0')}`,
    }),
  );
  await call('POST', 'enrollments', admin, { studentId, groupId, startDate: '2026-11-01' });
  const userId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId }).where(eq(students.id, studentId));
  await linkParentOnBot(db, studentId);
  return tokenFor(t, db, userId, 'student');
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  const tokens: Map<RoleCode, string> = await tokensForAllRoles(t, db);
  admin = tokens.get('admin') ?? '';
  const teacherId = await createUserWithRole(db, 'teacher');
  teacher = await tokenFor(t, db, teacherId, 'teacher');
  otherTeacher = await tokenFor(t, db, await createUserWithRole(db, 'teacher'), 'teacher');
  const courseId = idOf(
    await call('POST', 'courses', admin, {
      name: 'Kimyo',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    }),
  );
  const roomId = idOf(await call('POST', 'rooms', admin, { name: 'Xona 7', capacity: 20 }));
  groupId = idOf(
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'CHEM-RASCH-01',
      maxStudents: 20,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
  for (let i = 1; i <= 15; i++) pupils.push(await pupil(i));
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

/** 4 variantli savol (kalit `abcd`) + 5-savol yozma (`12,5`). Javoblar o'quvchiga qarab farq qiladi. */
function sheet(i: number): Record<string, string | null> {
  const key = ['a', 'b', 'c', 'd'];
  const out: Record<string, string | null> = {};
  key.forEach((k, j) => {
    out[String(j + 1)] = (i + j * 3) % 5 < 2 + (i % 3) ? k : 'x';
  });
  out['5'] = i % 2 === 0 ? '12.5' : '13';
  return out;
}

async function onlineTest(submitters: number): Promise<string> {
  const made = await call('POST', 'tests/online', teacher, {
    groupId,
    title: 'Rasch',
    date: '2026-12-13',
    questionCount: 5,
    settings: { writtenCount: 1 },
  });
  const id = idOf(made);
  const key = await call('PUT', `tests/${id}/key`, teacher, { text: 'abcd', written: '5: 12,5' });
  expect(key.statusCode, key.body).toBe(200);
  await attachPaper(db, id);
  expect((await call('POST', `tests/${id}/open`, teacher)).statusCode).toBe(201);
  for (const [i, token] of pupils.slice(0, submitters).entries()) {
    await call('POST', `tests/${id}/attempt`, token);
    await call('PUT', `tests/${id}/attempt/answers`, token, { clientSeq: 1, answers: sheet(i) });
    expect((await call('POST', `tests/${id}/attempt/submit`, token, {})).statusCode).toBe(201);
  }
  return id;
}

describe('T-280 yozma kalit va T-281 Rasch (F-07, F-08)', () => {
  it('yozma savol raqamli kalit bilan baholanadi (12.5 = 12,5)', async () => {
    const id = await onlineTest(2);
    const view = (await call('GET', `tests/${id}/attempt`, pupils[0] ?? '')).json<{
      writtenFrom: number | null;
      score: { correct: number; wrong: number } | null;
    }>();
    expect(view.writtenFrom).toBe(5);
    // 1- va 3-savol to'g'ri + yozma «12.5» ≡ «12,5» (T-270 raqam normalizatsiyasi)
    expect(view.score).toMatchObject({ correct: 3, wrong: 2 });
    const keyRes = await call('GET', `tests/${id}/key`, teacher);
    const answers = keyRes.json<{ answers: { t: string }[] }>().answers;
    expect(answers.map((a) => a.t)).toEqual(['choice', 'choice', 'choice', 'choice', 'numeric']);
  });

  it('yozma kalit yetishmasa — 400 va aniq xato', async () => {
    const id = idOf(
      await call('POST', 'tests/online', teacher, {
        groupId,
        title: 'Yozma xato',
        date: '2026-12-13',
        questionCount: 5,
        settings: { writtenCount: 2 },
      }),
    );
    const res = await call('PUT', `tests/${id}/key`, teacher, { text: 'abc', written: '4: 1' });
    expect(res.statusCode).toBe(400);
    expect(JSON.stringify(res.json())).toMatch(/5-savol/u);
  });

  it('15 tadan kam topshiruvchi — tayyor emas; 15 ta — standart ball va daraja', async () => {
    const few = await onlineTest(3);
    const f = (await call('GET', `tests/${few}/rasch`, teacher)).json<TestRaschView>();
    expect(f).toMatchObject({ ready: false, attempts: 3, needed: 15, students: [] });

    const id = await onlineTest(15);
    const res = await call('GET', `tests/${id}/rasch`, teacher);
    expect(res.statusCode).toBe(200);
    const view = res.json<TestRaschView>();
    expect(view.ready).toBe(true);
    expect(view.students).toHaveLength(15);
    const scores = view.students.map((s) => s.standardScore);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(scores.every((s) => s >= 0 && s <= 100)).toBe(true);
  });

  it('RBAC: boshqa guruh ustozi 404, oʻquvchi 403', async () => {
    const id = await onlineTest(1);
    expect((await call('GET', `tests/${id}/rasch`, otherTeacher)).statusCode).toBe(404);
    expect((await call('GET', `tests/${id}/rasch`, pupils[0] ?? '')).statusCode).toBe(403);
  });
});
