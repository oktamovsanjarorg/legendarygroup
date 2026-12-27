import type { AttemptView, MyOnlineTestItem, RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, seed, students, tests } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { linkParentOnBot } from '../../test/parent-link.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { attachPaper } from '../../test/test-paper.js';
import { AttemptsRegradeService } from './attempts-regrade.service.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let admin: string;
let teacher: string;
let pupil: string;
let outsider: string;
let groupId: string;
const studentIds = new Map<string, string>();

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

async function studentUser(fullName: string, phone: string, enroll: boolean): Promise<string> {
  const studentId = idOf(await call('POST', 'students', admin, { fullName, phone }));
  if (enroll)
    await call('POST', 'enrollments', admin, { studentId, groupId, startDate: '2026-11-01' });
  const userId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId }).where(eq(students.id, studentId));
  await linkParentOnBot(db, studentId);
  studentIds.set(fullName, studentId);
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

  it('40-band: xodim koʻrinishi — ?studentId, faqat oʻz doirasidagi oʻquvchi', async () => {
    const inGroup = studentIds.get('Test Oʻquvchi') ?? '';
    const res = await call('GET', `tests/online/mine?studentId=${inGroup}`, teacher);
    expect(res.statusCode).toBe(200);
    expect(res.json<MyOnlineTestItem[]>()).toEqual(await mine(pupil));
    const other = studentIds.get('Begona Oʻquvchi') ?? '';
    expect((await call('GET', `tests/online/mine?studentId=${other}`, teacher)).statusCode).toBe(
      404,
    );
    expect((await call('GET', `tests/online/mine?studentId=${other}`, admin)).statusCode).toBe(200);
    expect((await call('GET', 'tests/online/mine?studentId=x', admin)).statusCode).toBe(400);
  });
});

describe('T-275 javoblar koʻrib chiqish (reveal)', () => {
  const ANSWERS = { '1': 'a', '2': 'b', '3': 'c', '4': 'd', '5': 'd' }; // kalit abcda: 5-savol xato
  const CORRECT_FIELD = '"correct":"';

  async function submitted(reveal: 'never' | 'after_close' | 'after_submit'): Promise<string> {
    const id = await openTest({ timeLimitMin: 30, reveal });
    await call('POST', `tests/${id}/attempt`, pupil);
    await call('PUT', `tests/${id}/attempt/answers`, pupil, { clientSeq: 1, answers: ANSWERS });
    return id;
  }
  const submit = (id: string) => call('POST', `tests/${id}/attempt/submit`, pupil, {});
  const get = (id: string) => call('GET', `tests/${id}/attempt`, pupil);
  const closeNow = (id: string) =>
    db
      .update(tests)
      .set({
        settings: {
          opensAt: '2026-12-01T00:00:00Z',
          closesAt: '2026-12-01T01:00:00Z',
          reveal: 'after_close',
        },
      })
      .where(eq(tests.id, id));

  it('jarayondagi urinish — review null', async () => {
    const id = await submitted('after_submit');
    const res = await get(id);
    expect(res.json<AttemptView>().review).toBeNull();
    expect(res.body).not.toContain(CORRECT_FIELD);
  });

  it('after_close: test ochiq ekan — null va javobda kalit yoʻq; yopilgach — toʻliq', async () => {
    const id = await submitted('after_close');
    const res = await submit(id);
    expect(res.json<AttemptView>().review).toBeNull();
    expect(res.body).not.toContain(CORRECT_FIELD);
    expect((await get(id)).body).not.toContain(CORRECT_FIELD);

    await closeNow(id);
    const after = (await get(id)).json<AttemptView>();
    expect(after.review).toEqual([
      { q: 1, answer: 'a', correct: 'a', state: 'correct' },
      { q: 2, answer: 'b', correct: 'b', state: 'correct' },
      { q: 3, answer: 'c', correct: 'c', state: 'correct' },
      { q: 4, answer: 'd', correct: 'd', state: 'correct' },
      { q: 5, answer: 'd', correct: 'a', state: 'wrong' },
    ]);
  });

  it('after_submit: topshirilishi bilan, test ochiq boʻlsa ham', async () => {
    const id = await submitted('after_submit');
    const res = await submit(id);
    expect(res.json<AttemptView>().review?.find((r) => r.q === 5)).toEqual({
      q: 5,
      answer: 'd',
      correct: 'a',
      state: 'wrong',
    });
  });

  it('never: yopilgandan keyin ham null, kalit javobda yoʻq', async () => {
    const id = await submitted('never');
    await submit(id);
    await db
      .update(tests)
      .set({
        settings: {
          opensAt: '2026-12-01T00:00:00Z',
          closesAt: '2026-12-01T01:00:00Z',
          reveal: 'never',
        },
      })
      .where(eq(tests.id, id));
    const res = await get(id);
    expect(res.json<AttemptView>().review).toBeNull();
    expect(res.body).not.toContain(CORRECT_FIELD);
  });

  it('kalit oʻzgarib qayta baholangach (savol bekor) — review yangi kalitni aks ettiradi', async () => {
    const id = await submitted('after_submit');
    await submit(id);
    const choice = (v: string) => ({ t: 'choice', v });
    const key = await call('PUT', `tests/${id}/key`, teacher, {
      answers: [choice('a'), choice('b'), choice('c'), choice('d'), { t: 'void' }],
    });
    expect(key.statusCode).toBe(200);
    // Qayta baholash tugamaguncha (eski versiya) — review yashiriladi, eski holat yangi kalit bilan aralashmaydi
    expect((await get(id)).json<AttemptView>().review).toBeNull();
    await t.app.get(AttemptsRegradeService).regrade(id);
    const review = (await get(id)).json<AttemptView>().review;
    expect(review?.find((r) => r.q === 5)).toEqual({
      q: 5,
      answer: 'd',
      correct: null,
      state: 'void',
    });
    expect(review?.filter((r) => r.state === 'correct')).toHaveLength(4);
  });
});
