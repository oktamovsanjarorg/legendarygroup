import type { AnswerKeyView, OnlineTestView, RoleCode } from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  createDb,
  type Database,
  outboxEvents,
  seed,
  students,
  testAttempts,
} from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { attachPaper } from '../../test/test-paper.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let teacher: string;
let stranger: string;
let groupId: string;

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT';
const call = (method: Method, url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });

const create = async (body: object = {}) =>
  call('POST', 'tests/online', teacher, {
    groupId,
    title: 'Mock 1',
    date: '2026-12-13',
    questionCount: 5,
    ...body,
  });

const openedEvents = async (testId: string) =>
  (await db.select().from(outboxEvents).where(eq(outboxEvents.type, 'OnlineTestOpened'))).filter(
    (e) => e.payload['testId'] === testId,
  );

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const admin = tokens.get('admin')!;
  const teacherId = await createUserWithRole(db, 'teacher');
  teacher = await tokenFor(t, db, teacherId, 'teacher');
  stranger = await tokenFor(t, db, await createUserWithRole(db, 'teacher'), 'teacher');
  const courseId = (
    await call('POST', 'courses', admin, {
      name: 'Matematika',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    })
  ).json<{ id: string }>().id;
  const roomId = (await call('POST', 'rooms', admin, { name: 'Xona 7', capacity: 20 })).json<{
    id: string;
  }>().id;
  groupId = (
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'MATH-ONLINE-01',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    })
  ).json<{ id: string }>().id;
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-272 onlayn test — ustoz API', () => {
  it('yaratadi: boʻlim berilmasa har savol 1 ball; holat draft; notoʻgʻri boʻlim 400', async () => {
    const res = await create({ scale: 'five_point' });
    expect(res.statusCode).toBe(201);
    expect(res.json<OnlineTestView>()).toMatchObject({
      mode: 'online',
      questionCount: 5,
      scale: 'five_point',
      sections: [{ id: 'all', from: 1, to: 5, pointsMilli: '1000' }],
      keyCount: 0,
      keyVersion: 1,
      state: 'draft',
    });
    const bad = await create({ sections: [{ id: 'a', from: 1, to: 3, pointsMilli: '1000' }] });
    expect(bad.statusCode).toBe(400);
    expect(bad.json()).toMatchObject({
      code: 'SECTIONS_INVALID',
      details: ['4–5 savollar hech bir boʻlimda yoʻq.'],
    });
  });

  it('ruxsat: ota-ona 403; boshqa guruh ustozi testni umuman topmaydi (404, mavjudligi ham bilinmaydi)', async () => {
    const id = (await create()).json<OnlineTestView>().id;
    expect(
      (await call('POST', 'tests/online', tokens.get('guardian')!, { groupId })).statusCode,
    ).toBe(403);
    expect((await call('GET', `tests/${id}/key`, tokens.get('guardian')!)).statusCode).toBe(403);
    expect((await call('GET', `tests/${id}/key`, stranger)).statusCode).toBe(404);
    expect((await call('PUT', `tests/${id}/key`, stranger, { text: 'abcda' })).statusCode).toBe(
      404,
    );
    expect((await call('POST', `tests/${id}/open`, stranger)).statusCode).toBe(404);
  });

  it('kalit (BR-44): xato boʻlsa saqlanmaydi; toʻgʻrisi faqat xodimga; auditda kalitning oʻzi yoʻq', async () => {
    const id = (await create()).json<OnlineTestView>().id;
    const bad = await call('PUT', `tests/${id}/key`, teacher, { text: 'abcdz' });
    expect(bad.statusCode).toBe(400);
    expect(bad.json()).toMatchObject({ code: 'KEY_INVALID' });
    const short = await call('PUT', `tests/${id}/key`, teacher, {
      answers: [{ t: 'choice', v: 'a' }],
    });
    expect(short.json()).toMatchObject({
      code: 'KEY_INVALID',
      details: ['Kalitda 1 ta javob, testda 5 ta savol.'],
    });
    const ok = await call('PUT', `tests/${id}/key`, teacher, { text: '1-a 2-b 3-c 4-d 5-a' });
    expect(ok.json<OnlineTestView>()).toMatchObject({ keyCount: 5, keyVersion: 1 });
    const key = (await call('GET', `tests/${id}/key`, teacher)).json<AnswerKeyView>();
    expect(key.answers.map((a) => (a?.t === 'choice' && 'v' in a ? a.v : null))).toEqual([
      'a',
      'b',
      'c',
      'd',
      'a',
    ]);
    // Oddiy test sahifasi (GET /tests/:id) kalitni qaytarmaydi
    expect(JSON.stringify((await call('GET', `tests/${id}`, teacher)).json())).not.toContain(
      'choice',
    );
    const [log] = await db.select().from(auditLogs).where(eq(auditLogs.action, 'test.key.set'));
    expect(log?.after).toEqual({ keyVersion: 1, filled: 5, questionCount: 5 });
    // Kalit qayta kiritilsa versiya oshadi (BR-46 — qayta baholash T-277)
    const again = await call('PUT', `tests/${id}/key`, teacher, { text: 'aaaaa' });
    expect(again.json<OnlineTestView>().keyVersion).toBe(2);
  });

  it('ochish: kalit toʻliq boʻlmasa 409; ochilsa bitta «Test ochildi» eventi; yopish', async () => {
    const id = (await create()).json<OnlineTestView>().id;
    expect((await call('POST', `tests/${id}/close`, teacher)).json()).toMatchObject({
      code: 'TEST_NOT_OPEN',
    });
    await call('PUT', `tests/${id}/key`, teacher, {
      answers: [{ t: 'choice', v: 'a' }, null, null, null, null],
    });
    const early = await call('POST', `tests/${id}/open`, teacher);
    expect(early.statusCode).toBe(409);
    expect(early.json()).toMatchObject({ code: 'KEY_INCOMPLETE', details: { keyCount: 1 } });

    await call('PUT', `tests/${id}/key`, teacher, { text: 'abcde'.replace('e', 'a') });
    await attachPaper(db, id);
    const opened = await call('POST', `tests/${id}/open`, teacher);
    expect(opened.json<OnlineTestView>().state).toBe('open');
    await call('POST', `tests/${id}/open`, teacher);
    expect(await openedEvents(id)).toHaveLength(1);
    expect((await openedEvents(id))[0]?.payload).toMatchObject({
      testId: id,
      groupId,
      title: 'Mock 1',
    });

    const closed = await call('POST', `tests/${id}/close`, teacher);
    expect(closed.json<OnlineTestView>().state).toBe('closed');
  });

  it('urinish boshlangach savollar soni va boʻlimlar oʻzgarmaydi; nom va sozlama oʻzgaradi', async () => {
    const id = (await create()).json<OnlineTestView>().id;
    const grown = await call('PATCH', `tests/${id}/online`, teacher, { questionCount: 7 });
    expect(grown.json<OnlineTestView>().sections).toEqual([
      { id: 'all', from: 1, to: 7, pointsMilli: '1000' },
    ]);
    const [student] = await db
      .insert(students)
      .values({
        fullName: 'Onlayn Oʻquvchi',
        searchName: 'onlayn oquvchi',
        birthDate: '2011-01-01',
      })
      .returning();
    await db.insert(testAttempts).values({ testId: id, studentId: student!.id });
    const locked = await call('PATCH', `tests/${id}/online`, teacher, { questionCount: 6 });
    expect(locked.statusCode).toBe(409);
    expect(locked.json()).toMatchObject({ code: 'TEST_HAS_ATTEMPTS' });
    const renamed = await call('PATCH', `tests/${id}/online`, teacher, {
      title: 'Mock 1 (tuzatilgan)',
      settings: { timeLimitMin: 60 },
    });
    expect(renamed.json<OnlineTestView>()).toMatchObject({
      title: 'Mock 1 (tuzatilgan)',
      questionCount: 7,
      settings: { timeLimitMin: 60 },
    });
  });
});
