import type {
  GuardianHome,
  MyOnlineTestItem,
  OnlineTestView,
  StudentProgressResponse,
  StudentResultsResponse,
  TeacherTestItem,
  TestResultsResponse,
} from '@lg/contracts';
import { closeDb, enrollments, notifications, outboxEvents, studentGuardians, tests } from '@lg/db';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { dispatchEvents } from '../../test/dispatch-event.js';
import { createTestsWorld, dayAt, type TestsWorld } from '../../test/tests-fixture.js';

let w: TestsWorld;
type Person = TestsWorld['teacher'];
let both: Person;
let one: Person;
let parent: Person;

beforeAll(async () => {
  w = await createTestsWorld();
  both = await w.student('Ikki Guruhli', [w.g1, w.g2]);
  one = await w.student('Birinchi Guruhli', [w.g1]);
  parent = await w.parentOf(both.id);
});
afterAll(async () => {
  await closeDb(w.db);
  await w.t.close();
});

const give = async (targets: object, more: object = {}, token = w.teacher.token) => {
  const res = await w.give(token, { targets, ...more });
  expect(res.statusCode, res.body).toBe(201);
  return res.json<OnlineTestView>().id;
};
const cron = (id: string) => w.t.app.get(CronJobs).get(id)!.run();
const close = async (id: string) => {
  expect((await w.call('POST', `tests/${id}/close`, w.teacher.token)).statusCode).toBe(201);
  await cron('tests.attempt-sweeper');
};
const period = `from=${dayAt(-7)}&to=${dayAt(0)}`;
const get = async <T>(url: string, token: string) => {
  const res = await w.call('GET', url, token);
  expect(res.statusCode, `${url}: ${res.body}`).toBe(200);
  return res.json<T>();
};
const report = async (token: string, studentId = both.id) =>
  (await get<StudentResultsResponse>(`results/student?studentId=${studentId}&${period}`, token))
    .groups;
const testsIn = (groups: StudentResultsResponse['groups'], id: string) =>
  groups.flatMap((g) => g.tests.filter((x) => x.id === id));
const parentMessages = async (id: string) => {
  await dispatchEvents(w.t, w.db, 'TestResultsPublished');
  return w.db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.type, 'test_results_published'),
        sql`${notifications.dedupeKey} like ${`%${id}%`}`,
      ),
    );
};

describe('T-535 onlayn natija oʻzi yetib boradi (2-xato, FR-GRD-5/6)', () => {
  it('test yopilgach: ustoz, oʻquvchi va ota-ona natijani koʻradi, ota-onaga bitta xabar', async () => {
    const id = await give({ groupIds: [w.g1, w.g2], studentIds: [] });
    await w.solve(id, both.token, 'abcdc');
    await cron('tests.attempt-sweeper');
    expect(testsIn(await report(both.token), id)).toEqual([]);

    await close(id);
    await cron('tests.attempt-sweeper');
    const view = await get<OnlineTestView>(`tests/${id}/online`, w.teacher.token);
    expect(view).toMatchObject({ state: 'closed', published: true, unsentResults: false });
    const item = (await get<TeacherTestItem[]>('tests/mine', w.teacher.token)).find(
      (i) => i.id === id,
    );
    expect(item).toMatchObject({ submitted: 1, averagePercent: 80 });

    // Ikki guruhda boʻlsa ham oʻz hisobotida bitta marta; ota-onada oʻrin yoʻq.
    expect(testsIn(await report(both.token), id)).toMatchObject([{ score: 4, pct: 80, rank: 1 }]);
    expect(testsIn(await report(parent.token), id)).toMatchObject([{ score: 4, rank: null }]);
    const progress = await get<StudentProgressResponse>(
      `grades/students/${both.id}/progress`,
      parent.token,
    );
    expect(progress.testResults.filter((x) => x.testId === id)).toHaveLength(1);
    const full = await get<TestResultsResponse>(`results/test?testId=${id}`, w.teacher.token);
    expect(full.test).toMatchObject({ groupId: null, groupName: 'Kimyo 1, Kimyo 2' });
    expect(full.rows.map((r) => r.studentId)).toEqual([both.id]);
    expect(full.missing.map((r) => r.studentId)).toContain(one.id);

    expect(await parentMessages(id)).toHaveLength(1);
    const events = await w.db
      .select()
      .from(outboxEvents)
      .where(
        and(
          eq(outboxEvents.type, 'TestResultsPublished'),
          sql`${outboxEvents.payload} ->> 'testId' = ${id}`,
        ),
      );
    expect(events).toHaveLength(1);
    // Tunda eʼlon qilinsa 08:00 gacha kutadi (Sanjar, 30.12).
    for (const m of await parentMessages(id)) expect(m.payload).toMatchObject({ night: 'defer' });
  });

  it('T-580: «Xabar oladi» oʻchirilgan ota-onaga natija xabari bormaydi', async () => {
    const mute = (notify: boolean) =>
      w.db.update(studentGuardians).set({ notify }).where(eq(studentGuardians.studentId, both.id));
    const id = await give({ groupIds: [w.g1], studentIds: [] });
    await w.solve(id, both.token, 'abcdc');
    await mute(false);
    try {
      await close(id);
      expect(await parentMessages(id)).toHaveLength(0);
    } finally {
      await mute(true);
    }
  });

  it('kimdir hali yechayotgan boʻlsa kutadi; natija boʻlmasa eʼlon qilinmaydi', async () => {
    const idle = await give({ groupIds: [w.g1], studentIds: [] });
    await close(idle);
    expect((await get<OnlineTestView>(`tests/${idle}/online`, w.teacher.token)).published).toBe(
      false,
    );

    const busy = await give({ groupIds: [w.g1], studentIds: [] });
    await w.solve(busy, one.token);
    await w.call('POST', `tests/${busy}/attempt`, both.token);
    // Yopilish hozirgina: tarmoq imtiyozi (10 soniya) ichida ikkinchi oʻquvchi hali topshirishi mumkin.
    await close(busy);
    expect((await get<OnlineTestView>(`tests/${busy}/online`, w.teacher.token)).published).toBe(
      false,
    );
    await w.call('POST', `tests/${busy}/attempt/submit`, both.token, {});
    await cron('tests.attempt-sweeper');
    expect((await get<OnlineTestView>(`tests/${busy}/online`, w.teacher.token)).published).toBe(
      true,
    );
  });

  it('ustoz oldindan yuborsa ham kech topshirgan yoʻqolmaydi va ota-onaga takror ketmaydi', async () => {
    const id = await give({ groupIds: [w.g1], studentIds: [] });
    expect((await w.call('POST', `tests/${id}/publish`, w.teacher.token)).json()).toMatchObject({
      code: 'TEST_NO_RESULTS',
    });
    await w.solve(id, both.token);
    expect((await w.call('POST', `tests/${id}/publish`, w.teacher.token)).statusCode).toBe(201);
    expect(await parentMessages(id)).toHaveLength(1);
    const otherParent = await w.parentOf(one.id);
    await w.solve(id, one.token);
    const view = await get<OnlineTestView>(`tests/${id}/online`, w.teacher.token);
    expect(view).toMatchObject({ published: true, unsentResults: true });
    await close(id);
    const sent = await parentMessages(id);
    expect(sent.map((n) => n.userId).sort()).toEqual([otherParent.userId, parent.userId].sort());
  });

  it('tanlangan oʻquvchi testi: oʻz natijasida bor, guruh jurnali va reytingiga kirmaydi', async () => {
    const id = await give({ groupIds: [], studentIds: [both.id] });
    await w.solve(id, both.token, 'aaaaa');
    await close(id);
    expect(testsIn(await report(both.token), id)).toMatchObject([{ score: 2, rank: null }]);
    expect(testsIn(await report(parent.token), id)).toHaveLength(1);
    expect(testsIn(await report(w.teacher.token), id)).toHaveLength(1);
    expect(testsIn(await report(w.assistant.token), id)).toEqual([]);
    const journal = await get<{ tests: { id: string }[] }>(
      `results/journal?groupId=${w.g1}&${period}`,
      w.teacher.token,
    );
    expect(journal.tests.map((x) => x.id)).not.toContain(id);
    const detail = await get<{ groupAverage: number | null }>(
      `guardian/tests/${id}?studentId=${both.id}`,
      parent.token,
    );
    expect(detail.groupAverage).toBeNull();
  });

  it('kech qoʻshilgan oʻquvchining balli jurnalda; ota-onadagi oʻrtacha — farzand guruhi boʻyicha', async () => {
    const id = await give({ groupIds: [w.g1, w.g2], studentIds: [] });
    await w.db
      .update(tests)
      .set({ date: dayAt(-2) })
      .where(eq(tests.id, id));
    const late = await w.student('Kech Qoʻshilgan', [w.g2], dayAt(0));
    const lateParent = await w.parentOf(late.id);
    await w.solve(id, late.token, 'aaaaa');
    await w.solve(id, both.token);
    await w.solve(id, one.token, 'bbbbb');
    await close(id);
    expect(testsIn(await report(late.token, late.id), id)).toMatchObject([{ score: 2 }]);
    const home = await get<GuardianHome>(`guardian/home?studentId=${late.id}`, lateParent.token);
    // Kimyo 2: 40 % va 100 % → 70; Kimyo 1 dagi 20 % hisobga kirmaydi.
    expect(home.lastTest).toMatchObject({ testId: id, percent: 40, groupAverage: 70 });
  });
});

describe('T-535 ota-onada «Test berildi» va rejalangan boshlanish', () => {
  it('ochiq test holati: ishlamadi → ishlayapti → ishladi; yopilgach yoʻqoladi', async () => {
    const id = await give({ groupIds: [w.g1, w.g2], studentIds: [] });
    const card = async () =>
      (
        await get<GuardianHome>(`guardian/home?studentId=${both.id}`, parent.token)
      ).assignedTests?.filter((x) => x.testId === id);
    expect(await card()).toMatchObject([{ status: 'not_started', questionCount: 5 }]);
    await w.call('POST', `tests/${id}/attempt`, both.token);
    expect(await card()).toMatchObject([{ status: 'in_progress' }]);
    await w.call('POST', `tests/${id}/attempt/submit`, both.token, {});
    expect(await card()).toMatchObject([{ status: 'done' }]);
    await close(id);
    expect(await card()).toEqual([]);
  });

  it('rejalangan test vaqtida bir marta xabar qiladi; tugash vaqti oʻtgan boʻlsa — 400', async () => {
    const at = (ms: number) => new Date(Date.now() + ms).toISOString();
    const targets = { groupIds: [w.g1], studentIds: [] };
    const id = await give(targets, { settings: { opensAt: at(3_600_000) } });
    const opened = async () =>
      (
        await w.db.select().from(outboxEvents).where(eq(outboxEvents.type, 'OnlineTestOpened'))
      ).filter((e) => (e.payload as { testId: string }).testId === id).length;
    const state = async () =>
      (await get<MyOnlineTestItem[]>('tests/online/mine', one.token)).find((x) => x.testId === id)
        ?.state;
    expect(await state()).toBe('scheduled');
    await cron('tests.scheduled-open');
    expect(await opened()).toBe(0);
    await w.db
      .update(tests)
      .set({ settings: { opensAt: at(-1000), reveal: 'after_close', variants: 4 } })
      .where(eq(tests.id, id));
    await cron('tests.scheduled-open');
    await cron('tests.scheduled-open');
    expect(await opened()).toBe(1);
    expect(await state()).toBe('open');

    const past = await w.give(w.teacher.token, { targets, settings: { closesAt: at(-1000) } });
    expect(past.json<{ code: string }>().code).toBe('TEST_CLOSES_IN_PAST');
  });

  it('guruhdan chiqqan oʻquvchi ochiq testni koʻrmaydi, topshirgan natijasi esa saqlanadi', async () => {
    const id = await give({ groupIds: [w.g2], studentIds: [] });
    const gone = await w.student('Ketgan Oʻquvchi', [w.g2]);
    await w.solve(id, gone.token);
    await w.db
      .update(enrollments)
      .set({ endDate: dayAt(-1), endReason: 'left' })
      .where(eq(enrollments.studentId, gone.id));
    expect((await w.call('POST', `tests/${id}/attempt`, gone.token)).statusCode).toBe(404);
    await close(id);
    expect((await get<OnlineTestView>(`tests/${id}/online`, w.teacher.token)).published).toBe(true);
  });
});
