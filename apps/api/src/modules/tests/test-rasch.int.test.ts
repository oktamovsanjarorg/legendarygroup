import type { RoleCode, TestRaschView } from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  groups,
  seed,
  students,
  testAttempts,
  tests,
  testTargets,
} from '@lg/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dispatchEvents } from '../../test/dispatch-event.js';
import { linkParentOnBot } from '../../test/parent-link.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { attachPaper } from '../../test/test-paper.js';
import { AttemptsRegradeService } from './attempts-regrade.service.js';
import { RaschKeepService } from './rasch-keep.service.js';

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

const rasch = async (id: string) =>
  (await call('GET', `tests/${id}/rasch`, teacher)).json<TestRaschView>();
const attemptsOf = (id: string) =>
  db.select().from(testAttempts).where(eq(testAttempts.testId, id));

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

  it('BR-53: birinchi topshiruvchidan ball va daraja, «dastlabki»; hech kim topshirmagan — tayyor emas', async () => {
    const none = await onlineTest(0);
    expect(await rasch(none)).toMatchObject({ state: 'ok', ready: false, attempts: 0 });
    const id = await onlineTest(1);
    // 5 tadan 3 ta toʻgʻri, teng ogʻirlik: 50 + 14·ln(3.5 / 2.5)
    expect(await rasch(id)).toMatchObject({
      state: 'ok',
      legacy: false,
      ready: true,
      attempts: 1,
      preliminary: true,
      calibrateAt: 30,
      testPartOnly: true,
      students: [{ standardScore: 54.7, level: 'C+' }],
    });
  });

  it('BR-53: topshirgandagi ball saqlanadi va keyin pasaymaydi; kalit oʻzgarsa qayta hisoblanadi', async () => {
    const id = await onlineTest(3);
    await dispatchEvents(t, db, 'OnlineTestAttemptClosed');
    const kept = await attemptsOf(id);
    expect(kept.map((a) => a.raschScore)).toEqual(expect.arrayContaining([54.7]));
    expect(kept.every((a) => a.raschScore !== null)).toBe(true);
    const keep = t.app.get(RaschKeepService);
    expect(await keep.keep(id)).toBe(0);

    // Keyingi hisob pastroq chiqsa ham saqlangan ball koʻrinadi
    const low = kept.reduce((a, b) => ((a.raschScore ?? 0) <= (b.raschScore ?? 0) ? a : b));
    await db.update(testAttempts).set({ raschScore: 71.5 }).where(eq(testAttempts.id, low.id));
    const seen = (await rasch(id)).students.find((s) => s.studentId === low.studentId);
    expect(seen).toMatchObject({ standardScore: 71.5, level: 'A+' });

    // Kalit tuzatildi: eski kalitdagi ball qolmaydi
    const key = await call('PUT', `tests/${id}/key`, teacher, { text: 'abca', written: '5: 13' });
    expect(key.statusCode, key.body).toBe(200);
    expect(await keep.keep(id)).toBe(0);
    await t.app.get(AttemptsRegradeService).regrade(id);
    const after = (await attemptsOf(id)).map((a) => a.raschScore);
    expect(after).not.toContain(71.5);
    expect(after).not.toContain(null);
  });

  it('BR-53: eʼlon qilingan eski test oldingi hisobda qoladi (15 kishi, oʻrtacha 50)', async () => {
    const few = await onlineTest(3);
    const id = await onlineTest(15);
    await db
      .update(tests)
      .set({ raschVersion: 1 })
      .where(inArray(tests.id, [few, id]));
    expect(await rasch(few)).toMatchObject({
      legacy: true,
      ready: false,
      needed: 15,
      students: [],
    });
    const view = await rasch(id);
    expect(view).toMatchObject({ legacy: true, ready: true, preliminary: false });
    const scores = view.students.map((s) => s.standardScore);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(scores.reduce((a, s) => a + s, 0) / 15).toBeCloseTo(50, 0);
    expect(await t.app.get(RaschKeepService).keep(id)).toBe(0);
  });

  it('BR-53: fan nomaʼlum — hisoblanmaydi; chet tili va DTM — koʻrsatilmaydi', async () => {
    const id = await onlineTest(1);
    const subject = (value: string | null) =>
      db.update(groups).set({ subject: value }).where(eq(groups.id, groupId));
    await subject('Robototexnika');
    expect(await rasch(id)).toMatchObject({ state: 'no_subject', ready: false, students: [] });
    expect(await t.app.get(RaschKeepService).keep(id)).toBe(0);
    await subject('Ingliz tili');
    expect(await rasch(id)).toMatchObject({ state: 'not_applicable', students: [] });
    await subject('Matematika');
    expect(await rasch(id)).toMatchObject({ state: 'ok', ready: true, testPartOnly: false });
    await subject(null);
    await db.update(tests).set({ scale: 'dtm189' }).where(eq(tests.id, id));
    expect((await rasch(id)).state).toBe('not_applicable');
  });

  it('BR-53: tanlangan oʻquvchiga berilgan test — fani oʻquvchining guruhidan', async () => {
    const id = await onlineTest(1);
    const [a] = await attemptsOf(id);
    await db.delete(testTargets).where(eq(testTargets.testId, id));
    await db.insert(testTargets).values({ testId: id, studentId: a?.studentId ?? '' });
    expect(await rasch(id)).toMatchObject({ state: 'ok', testPartOnly: true });
  });

  it('RBAC: boshqa guruh ustozi 404, oʻquvchi 403', async () => {
    const id = await onlineTest(1);
    expect((await call('GET', `tests/${id}/rasch`, otherTeacher)).statusCode).toBe(404);
    expect((await call('GET', `tests/${id}/rasch`, pupils[0] ?? '')).statusCode).toBe(403);
  });
});
