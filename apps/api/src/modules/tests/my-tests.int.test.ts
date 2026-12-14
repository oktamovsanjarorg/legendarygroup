import type { MyOnlineTestItem, RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, seed, students } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let admin: string;
let teacher: string;
let pupil: string;
let outsider: string;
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
  if (open) expect((await call('POST', `tests/${id}/open`, teacher)).statusCode).toBe(201);
  return id;
}

async function studentUser(fullName: string, phone: string, enroll: boolean): Promise<string> {
  const studentId = idOf(await call('POST', 'students', admin, { fullName, phone }));
  if (enroll)
    await call('POST', 'enrollments', admin, { studentId, groupId, startDate: '2026-11-01' });
  const userId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId }).where(eq(students.id, studentId));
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
      name: 'PHYS-MINE-01',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
  pupil = await studentUser('Test Oʻquvchi', '+998931230301', true);
  // Boshqa guruhdagi (yozilmagan) oʻquvchi: ro'yxati bo'sh
  outsider = await studentUser('Begona Oʻquvchi', '+998931230302', false);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

const mine = async (token: string) => {
  const res = await call('GET', 'tests/online/mine', token);
  expect(res.statusCode).toBe(200);
  return res.json<MyOnlineTestItem[]>();
};

describe('T-275 mening onlayn testlarim (M-STU-06)', () => {
  it("qoralama ko'rinmaydi; ochiq test urinishsiz, topshirilgach ball bilan; yozilmaganga bo'sh", async () => {
    const draft = await openTest({ timeLimitMin: 30 }, false);
    const id = await openTest();
    let list = await mine(pupil);
    expect(list.map((i) => i.testId)).not.toContain(draft);
    const row = list.find((i) => i.testId === id);
    expect(row).toMatchObject({ state: 'open', questionCount: 5, timeLimitMin: 30, attempt: null });

    await call('POST', `tests/${id}/attempt`, pupil);
    list = await mine(pupil);
    expect(list.find((i) => i.testId === id)?.attempt).toMatchObject({
      status: 'started',
      score: null,
    });
    expect(list.find((i) => i.testId === id)?.attempt?.deadlineAt).toBeTruthy();

    await call('PUT', `tests/${id}/attempt/answers`, pupil, {
      clientSeq: 1,
      answers: { '1': 'a', '2': 'b', '3': 'c', '4': 'd', '5': 'd' },
    });
    await call('POST', `tests/${id}/attempt/submit`, pupil, {});
    const done = (await mine(pupil)).find((i) => i.testId === id);
    expect(done?.attempt).toMatchObject({ status: 'submitted', deadlineAt: null });
    expect(done?.attempt?.score).toMatchObject({ correct: 4, wrong: 1, blank: 0 });

    expect(await mine(outsider)).toEqual([]);
  });

  it("o'quvchi bo'lmagan foydalanuvchi — 403", async () => {
    expect((await call('GET', 'tests/online/mine', teacher)).statusCode).toBe(403);
  });
});
