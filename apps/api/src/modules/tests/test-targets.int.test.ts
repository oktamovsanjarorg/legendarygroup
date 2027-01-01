import type { MyOnlineTestItem, OnlineTestView, TeacherTestItem } from '@lg/contracts';
import { closeDb, notifications, outboxEvents, students, testAttempts, tests } from '@lg/db';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dispatchEvents } from '../../test/dispatch-event.js';
import { paperFile } from '../../test/test-paper.js';
import { createTestsWorld, dayAt, type TestsWorld } from '../../test/tests-fixture.js';

let w: TestsWorld;
type Person = TestsWorld['teacher'];
let both: Person;
let one: Person;
let two: Person;

beforeAll(async () => {
  w = await createTestsWorld();
  both = await w.student('Ikki Guruhli', [w.g1, w.g2]);
  one = await w.student('Birinchi Guruhli', [w.g1]);
  two = await w.student('Ikkinchi Guruhli', [w.g2]);
});
afterAll(async () => {
  await closeDb(w.db);
  await w.t.close();
});

const created = async (token: string, body: object): Promise<OnlineTestView> => {
  const res = await w.give(token, body);
  expect(res.statusCode, res.body).toBe(201);
  return res.json<OnlineTestView>();
};
const mine = async (p: Person, testId: string) =>
  (await w.call('GET', 'tests/online/mine', p.token))
    .json<MyOnlineTestItem[]>()
    .filter((i) => i.testId === testId);
const openedFor = async (testId: string) => {
  await dispatchEvents(w.t, w.db, 'OnlineTestOpened');
  const rows = await w.db
    .select({ userId: notifications.userId })
    .from(notifications)
    .where(
      and(
        eq(notifications.type, 'online_test_opened'),
        sql`${notifications.dedupeKey} like ${`%${testId}%`}`,
      ),
    );
  return rows.map((r) => r.userId).sort();
};
const eventsOf = (testId: string) =>
  w.db
    .select()
    .from(outboxEvents)
    .where(
      and(
        eq(outboxEvents.type, 'OnlineTestOpened'),
        sql`${outboxEvents.payload} ->> 'testId' = ${testId}`,
      ),
    );

describe('T-535 test bir nechta guruhga (FR-TST-1)', () => {
  it('ikki guruhdagi oʻquvchi testni bitta marta koʻradi va xabarni bitta marta oladi', async () => {
    const test = await created(w.teacher.token, {
      targets: { groupIds: [w.g1, w.g2], studentIds: [] },
    });
    expect(test).toMatchObject({ state: 'open', audience: 3, groupId: null, keyCount: 5 });
    expect(test.targets.groups.map((g) => g.name)).toEqual(['Kimyo 1', 'Kimyo 2']);
    expect(await mine(both, test.id)).toHaveLength(1);
    expect(await mine(two, test.id)).toHaveLength(1);
    expect(await openedFor(test.id)).toEqual([both.userId, one.userId, two.userId].sort());

    const list = (await w.call('GET', 'tests/mine', w.teacher.token)).json<TeacherTestItem[]>();
    expect(list.filter((i) => i.id === test.id)).toHaveLength(1);
    expect(list.find((i) => i.id === test.id)).toMatchObject({ audience: 3, submitted: 0 });
  });

  it('T-639: oddiy testda keyin kelgan oʻquvchi sanalmaydi, keyin ketgani sanaladi', async () => {
    const res = await w.call('POST', 'tests', w.teacher.token, {
      groupId: w.g1,
      title: 'Qogʻoz test',
      date: dayAt(-3),
      maxScore: 100,
    });
    expect(res.statusCode, res.body).toBe(201);
    const { id } = res.json<{ id: string }>();
    const count = async () =>
      (await w.call('GET', 'tests/mine', w.teacher.token))
        .json<TeacherTestItem[]>()
        .find((i) => i.id === id)?.audience;
    const before = await count();
    await w.student('Testdan Keyin', [w.g1], dayAt(-1));
    expect(await count()).toBe(before);
    await w.student('Test Kuni', [w.g1], dayAt(-3));
    expect(await count()).toBe((before ?? 0) + 1);
  });

  it('guruhga keyin qoʻshilgan oʻquvchi ochiq testni koʻradi va ishlay oladi', async () => {
    const test = await created(w.teacher.token, { targets: { groupIds: [w.g1], studentIds: [] } });
    const late = await w.student('Kech Qoʻshilgan', [w.g1], dayAt(0));
    expect(await mine(late, test.id)).toHaveLength(1);
    await w.solve(test.id, late.token);
    expect((await mine(late, test.id))[0]?.attempt).toMatchObject({ status: 'submitted' });
  });

  it('tanlangan oʻquvchi koʻradi; arxivlangani — koʻrmaydi, xabar ham olmaydi; tanlanmagani — 404', async () => {
    const gone = await w.student('Arxivdagi Oʻquvchi', [w.g1]);
    const test = await created(w.teacher.token, {
      targets: { groupIds: [], studentIds: [one.id, gone.id] },
    });
    await w.db.update(students).set({ archivedAt: new Date() }).where(eq(students.id, gone.id));
    expect(await mine(one, test.id)).toHaveLength(1);
    expect(await mine(gone, test.id)).toHaveLength(0);
    expect((await w.call('POST', `tests/${test.id}/attempt`, gone.token)).statusCode).toBe(404);
    expect((await w.call('POST', `tests/${test.id}/attempt`, both.token)).statusCode).toBe(404);
    expect(await openedFor(test.id)).toEqual([one.userId]);
    const fresh = await w.call('POST', 'tests/online', w.teacher.token, {
      title: 'Arxivga',
      date: dayAt(0),
      questionCount: 5,
      targets: { groupIds: [], studentIds: [gone.id] },
    });
    expect(fresh.statusCode).toBe(404);
  });

  it('oluvchi qoʻshilsa faqat yangisiga xabar; testni boshlagan guruh olib tashlanmaydi (409)', async () => {
    const test = await created(w.teacher.token, { targets: { groupIds: [w.g1], studentIds: [] } });
    const before = await openedFor(test.id);
    await w.solve(test.id, one.token);
    const url = `tests/${test.id}/targets`;
    const grown = await w.call('PUT', url, w.teacher.token, {
      groupIds: [w.g1, w.g2],
      studentIds: [],
    });
    expect(grown.statusCode, grown.body).toBe(200);
    expect(await openedFor(test.id)).toEqual([...before, two.userId].sort());

    const shrunk = await w.call('PUT', url, w.teacher.token, { groupIds: [w.g2], studentIds: [] });
    expect(shrunk.json<{ code: string }>().code).toBe('TEST_TARGET_HAS_ATTEMPT');
    const none = await w.call('PUT', url, w.teacher.token, { groupIds: [], studentIds: [] });
    expect(none.json<{ code: string }>().code).toBe('TEST_NO_TARGETS');
    const view = (
      await w.call('GET', `tests/${test.id}/online`, w.teacher.token)
    ).json<OnlineTestView>();
    expect(view.targets.groups).toHaveLength(2);
  });
});

describe('T-535 xabar savolsiz ketmaydi (1-xato)', () => {
  const draft = { questionCount: 5, title: 'Fayl keyin', send: false, fileId: undefined };

  it('fayl yoʻq — ochilmaydi va xabar yozilmaydi; fayl qoʻshilgach bir marta', async () => {
    const test = await created(w.teacher.token, { ...draft, groupId: w.g1 });
    expect(test.state).toBe('draft');
    const early = await w.call('POST', `tests/${test.id}/open`, w.teacher.token);
    expect(early.statusCode).toBe(409);
    expect(early.json<{ code: string }>().code).toBe('TEST_FILE_REQUIRED');
    expect(await eventsOf(test.id)).toHaveLength(0);
    expect(await mine(one, test.id)).toHaveLength(0);

    const saved = await w.call('PUT', `tests/${test.id}/online`, w.teacher.token, {
      title: 'Fayl keyin',
      date: dayAt(0),
      questionCount: 4,
      key: { text: 'abcd' },
      fileId: await paperFile(w.db),
      targets: { groupIds: [w.g1], studentIds: [] },
      send: true,
    });
    expect(saved.statusCode, saved.body).toBe(200);
    expect(saved.json<OnlineTestView>()).toMatchObject({ state: 'open', questionCount: 4 });
    expect(await eventsOf(test.id)).toHaveLength(1);
    const again = await w.call('PUT', `tests/${test.id}/online`, w.teacher.token, {
      title: 'Ikkinchi',
      date: dayAt(0),
      questionCount: 4,
      targets: { groupIds: [w.g1], studentIds: [] },
    });
    expect(again.json<{ code: string }>().code).toBe('TEST_ALREADY_SENT');
  });

  it('yuborish faylsiz yoki oluvchisiz soʻralsa — 400 va test umuman yaratilmaydi', async () => {
    const targets = { groupIds: [w.g1], studentIds: [] };
    const noFile = await w.give(w.teacher.token, { targets, fileId: undefined, title: 'Chala' });
    const noOne = await w.give(w.teacher.token, {
      targets: { groupIds: [], studentIds: [] },
      title: 'Chala',
    });
    const badKey = await w.give(w.teacher.token, { targets, key: { text: 'abc' }, title: 'Chala' });
    expect([noFile, noOne, badKey].map((r) => r.statusCode)).toEqual([400, 400, 400]);
    expect(await w.db.select().from(tests).where(eq(tests.title, 'Chala'))).toHaveLength(0);
  });

  it('bir xil id bilan qayta yuborilsa — bitta test va bitta xabar', async () => {
    const body = {
      id: '01990000-0000-7000-8000-00000000abcd',
      targets: { groupIds: [w.g1], studentIds: [] },
    };
    const first = await created(w.teacher.token, body);
    const second = await created(w.teacher.token, body);
    expect(second.id).toBe(first.id);
    expect(await eventsOf(first.id)).toHaveLength(1);
    expect(
      (await w.give(w.stranger.token, { ...body, targets: { groupIds: [w.g3] } })).statusCode,
    ).toBe(404);
    expect(await w.db.select().from(testAttempts).where(eq(testAttempts.testId, first.id))).toEqual(
      [],
    );
  });

  it('200 tadan koʻp savol — 400 (3-xato: forma ham shu chegaradan foydalanadi)', async () => {
    const targets = { groupIds: [w.g1], studentIds: [] };
    const ok = await w.give(w.teacher.token, {
      targets,
      questionCount: 200,
      key: { text: 'a'.repeat(200) },
    });
    expect(ok.statusCode).toBe(201);
    const over = await w.give(w.teacher.token, {
      targets,
      questionCount: 201,
      key: { text: 'a'.repeat(201) },
    });
    expect(over.statusCode).toBe(400);
  });
});
