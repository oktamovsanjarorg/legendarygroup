import type { AttemptView, MyOnlineTestItem, RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, guardians, seed, students } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { linkParentOnBot } from '../../test/parent-link.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { attachPaper } from '../../test/test-paper.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let admin: string;
let teacher: string;
let groupId: string;
let seq = 0;

type Method = 'GET' | 'POST' | 'PUT';
const call = (method: Method, url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;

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
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    }),
  );
  const roomId = idOf(await call('POST', 'rooms', admin, { name: 'Xona 52', capacity: 20 }));
  groupId = idOf(
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'CHEM-52',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

/** Guruhdagi, oʻzi botga ulangan, ota-onasi ulanmagan oʻquvchi. */
async function pupil(): Promise<{ id: string; token: string }> {
  const phone = `+9989352000${String((seq += 1)).padStart(2, '0')}`;
  const id = idOf(await call('POST', 'students', admin, { fullName: `Bola ${seq}`, phone }));
  await call('POST', 'enrollments', admin, { studentId: id, groupId, startDate: '2026-11-01' });
  const userId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId }).where(eq(students.id, id));
  return { id, token: await tokenFor(t, db, userId, 'student') };
}

async function openTest(): Promise<string> {
  const id = idOf(
    await call('POST', 'tests/online', teacher, {
      groupId,
      title: 'Yopiq natija',
      date: '2026-12-13',
      questionCount: 5,
      settings: { timeLimitMin: 30, reveal: 'after_submit' },
    }),
  );
  await call('PUT', `tests/${id}/key`, teacher, { text: 'abcda' });
  await attachPaper(db, id);
  expect((await call('POST', `tests/${id}/open`, teacher)).statusCode).toBe(201);
  return id;
}

const lockedUrls = (id: string) => [
  `tests/student/${id}`,
  `grades/students/${id}/progress`,
  `grades/history?studentId=${id}`,
  `results/student?studentId=${id}&from=2026-12-01&to=2026-12-20`,
  `reports/parent-digest/preview?studentId=${id}`,
  `reports/parent-digest/${id}/pdf`,
];

describe('BR-52: ota-onasi botga ulanmagan oʻquvchi', () => {
  it('natija, baho va reyting — 403 PARENT_REQUIRED; ota-ona ulangach darhol ochiladi', async () => {
    const p = await pupil();
    // Guruh reytingi oʻquvchiga ulangandan keyin ham yopiq (guruh doirasi) — oʻrni `progress`da
    for (const url of [...lockedUrls(p.id), `grades/groups/${groupId}/leaderboard`]) {
      const res = await call('GET', url, p.token);
      expect(res.statusCode, url).toBe(403);
      expect(res.json<{ code: string }>().code, url).toBe('PARENT_REQUIRED');
    }
    const { guardianId } = await linkParentOnBot(db, p.id);
    for (const url of lockedUrls(p.id))
      expect((await call('GET', url, p.token)).statusCode, url).toBe(200);
    // Ota-ona botdan uzildi — yana yopiq (keshlanmaydi)
    await db.update(guardians).set({ userId: null }).where(eq(guardians.id, guardianId));
    expect((await call('GET', `tests/student/${p.id}`, p.token)).statusCode).toBe(403);
  });

  it('fayl, havola va botga yuborish ham yopiq', async () => {
    const p = await pupil();
    const query = { studentId: p.id, from: '2026-12-01', to: '2026-12-20' };
    const request = { report: 'student', query };
    for (const [url, body] of [
      ['results/file', { request, format: 'pdf' }],
      ['results/link', { request, format: 'pdf' }],
      ['results/send', { request }],
    ] as const) {
      const res = await call('POST', url, p.token, body);
      expect(res.json<{ code: string }>().code, url).toBe('PARENT_REQUIRED');
    }
  });

  it('karta, jadval, davomat, testlar roʻyxati va taklif havolasi — ochiq', async () => {
    const p = await pupil();
    for (const url of [
      `students/${p.id}`,
      `students/${p.id}/lessons?from=2026-12-01&to=2026-12-07`,
      `attendance/history?studentId=${p.id}`,
      'tests/online/mine',
    ])
      expect((await call('GET', url, p.token)).statusCode, url).toBe(200);
    const invite = await call('POST', `students/${p.id}/guardian-invite`, p.token);
    expect(invite.statusCode).toBeLessThan(300);
  });

  it('test ishlaydi, lekin ball va tahlil kelmaydi; ulangach oʻsha urinishda koʻrinadi', async () => {
    const p = await pupil();
    const id = await openTest();
    expect((await call('POST', `tests/${id}/attempt`, p.token)).statusCode).toBe(201);
    const saved = await call('PUT', `tests/${id}/attempt/answers`, p.token, {
      clientSeq: 1,
      answers: { '1': 'a', '2': 'b', '3': 'a' },
    });
    expect(saved.json()).toMatchObject({ saved: true, clientSeq: 1 });
    const done = await call('POST', `tests/${id}/attempt/submit`, p.token, {});
    expect(done.statusCode).toBe(201);
    const closed = { status: 'submitted', score: null, review: null };
    expect(done.json<AttemptView>()).toMatchObject({ ...closed, answers: { '1': 'a' } });
    const view = async () =>
      (await call('GET', `tests/${id}/attempt`, p.token)).json<AttemptView>();
    const row = async () =>
      (await call('GET', 'tests/online/mine', p.token))
        .json<MyOnlineTestItem[]>()
        .find((i) => i.testId === id)?.attempt;
    expect(await view()).toMatchObject(closed);
    expect(await row()).toMatchObject({ status: 'submitted', score: null });

    await linkParentOnBot(db, p.id);
    expect((await view()).score).toMatchObject({ correct: 2, wrong: 1, blank: 2 });
    expect((await view()).review).toHaveLength(5);
    expect((await row())?.score).toMatchObject({ correct: 2 });
  });

  it('xodimga taʼsir qilmaydi: ustoz va admin oʻsha oʻquvchi natijasini koʻradi', async () => {
    const p = await pupil();
    for (const token of [teacher, admin])
      expect((await call('GET', `tests/student/${p.id}`, token)).statusCode).toBe(200);
  });
});
