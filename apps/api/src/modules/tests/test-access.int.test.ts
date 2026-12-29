import type {
  OnlineTestView,
  PaperRosterItem,
  TeacherTestItem,
  TestAudienceOptions,
} from '@lg/contracts';
import { auditLogs, closeDb } from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestsWorld, dayAt, type TestsWorld } from '../../test/tests-fixture.js';

let w: TestsWorld;
type Person = TestsWorld['teacher'];
let one: Person;
let three: Person;
let parent: Person;

beforeAll(async () => {
  w = await createTestsWorld();
  one = await w.student('Birinchi Guruhli', [w.g1]);
  three = await w.student('Uchinchi Guruhli', [w.g3]);
  parent = await w.parentOf(one.id);
});
afterAll(async () => {
  await closeDb(w.db);
  await w.t.close();
});

const give = async (token: string, targets: object, more: object = {}) => {
  const res = await w.give(token, { targets, ...more });
  expect(res.statusCode, res.body).toBe(201);
  return res.json<OnlineTestView>();
};
const status = async (method: 'GET' | 'POST' | 'PUT', url: string, token: string, body?: object) =>
  (await w.call(method, url, token, body)).statusCode;

/** Test sahifasidagi hamma soʻrovlar: begonaga birortasi ham ochilmasin. */
const TOUCHES = (id: string) =>
  [
    ['GET', `tests/${id}`],
    ['GET', `tests/${id}/score-sheet`],
    ['GET', `tests/${id}/online`],
    ['GET', `tests/${id}/key`],
    ['GET', `tests/${id}/paper`],
    ['GET', `tests/${id}/analysis`],
    ['GET', `tests/${id}/rasch`],
    ['GET', `tests/${id}/questions`],
    ['PUT', `tests/${id}/targets`, { groupIds: [], studentIds: [] }],
    ['PUT', `tests/${id}/key`, { text: 'abcda' }],
    ['POST', `tests/${id}/open`],
    ['POST', `tests/${id}/close`],
    ['POST', `tests/${id}/publish`],
  ] as const;

describe('T-535 kim test bera oladi (Q-62)', () => {
  it('yordamchi ustoz oʻz guruhiga beradi va boshqaradi; biriktirilmagan guruhga — 404', async () => {
    const test = await give(w.assistant.token, { groupIds: [w.g1], studentIds: [] });
    expect(test.state).toBe('open');
    expect(await status('GET', `tests/${test.id}/key`, w.assistant.token)).toBe(200);
    expect(await status('POST', `tests/${test.id}/close`, w.assistant.token)).toBe(201);

    for (const groupIds of [[w.g2], [w.g1, w.g3]])
      expect((await w.give(w.assistant.token, { targets: { groupIds } })).statusCode).toBe(404);
    const outside = { targets: { groupIds: [], studentIds: [three.id] } };
    expect((await w.give(w.assistant.token, outside)).statusCode).toBe(404);
    const add = { groupIds: [w.g1, w.g2], studentIds: [] };
    expect(await status('PUT', `tests/${test.id}/targets`, w.assistant.token, add)).toBe(404);
  });

  it('begona ustoz test, kalit va roʻyxatni koʻrmaydi (404); oʻquvchi va ota-ona — 403', async () => {
    const test = await give(w.teacher.token, { groupIds: [w.g1], studentIds: [] });
    const alone = await give(w.teacher.token, { groupIds: [], studentIds: [one.id] });
    for (const id of [test.id, alone.id])
      for (const [method, url, body] of TOUCHES(id)) {
        expect(await status(method, url, w.stranger.token, body), url).toBe(404);
        expect(await status(method, url, one.token, body), url).toBe(403);
        expect(await status(method, url, parent.token, body), url).toBe(403);
      }
    // Tanlangan oʻquvchi testini oʻsha guruhning yordamchisi ham koʻrmaydi — faqat bergan ustoz.
    expect(await status('GET', `tests/${alone.id}/online`, w.assistant.token)).toBe(404);
    const seen = async (token: string) =>
      (await w.call('GET', 'tests/mine', token)).json<TeacherTestItem[]>().map((i) => i.id);
    expect(await seen(w.stranger.token)).toEqual([]);
    expect(await seen(w.assistant.token)).not.toContain(alone.id);
    expect(await seen(w.teacher.token)).toEqual(expect.arrayContaining([test.id, alone.id]));
    for (const url of ['tests/mine', 'tests/whom'])
      for (const p of [one, parent]) expect(await status('GET', url, p.token), url).toBe(403);
    expect(await status('GET', `tests/mine?groupId=${w.g1}`, w.stranger.token)).toBe(404);
  });

  it('«Hozircha hech kim» testi faqat egasida; Direktor va Administrator hammasini koʻradi', async () => {
    const draft = await give(w.assistant.token, { groupIds: [], studentIds: [] }, { send: false });
    expect(draft).toMatchObject({ state: 'draft', audience: 0, groupId: null });
    expect(await status('GET', `tests/${draft.id}/online`, w.teacher.token)).toBe(404);
    for (const role of ['admin', 'director'] as const)
      expect(await status('GET', `tests/${draft.id}/online`, w.tokens.get(role)!)).toBe(200);
  });

  it('ikki ustozning guruhiga berilgan testda har biri faqat oʻz oʻquvchisini koʻradi', async () => {
    const admin = w.tokens.get('admin')!;
    const test = await give(admin, { groupIds: [w.g1, w.g3], studentIds: [] });
    await w.solve(test.id, one.token);
    await w.solve(test.id, three.token);
    const names = async (token: string) =>
      (await w.call('GET', `tests/${test.id}/paper`, token))
        .json<PaperRosterItem[]>()
        .map((r) => r.studentId);
    expect(await names(w.stranger.token)).toEqual([three.id]);
    expect(await names(admin)).toHaveLength(2);
    const view = (
      await w.call('GET', `tests/${test.id}/online`, w.stranger.token)
    ).json<OnlineTestView>();
    expect(view.targets.groups.map((g) => g.id)).toEqual([w.g3]);
    expect(view.audience).toBe(1);
    // Ustoz oʻz qismini saqlasa, koʻrinmaydigan guruh yoʻqolmaydi.
    const keep = { groupIds: [w.g3], studentIds: [] };
    expect(await status('PUT', `tests/${test.id}/targets`, w.stranger.token, keep)).toBe(200);
    const all = (await w.call('GET', `tests/${test.id}/online`, admin)).json<OnlineTestView>();
    expect(all.targets.groups).toHaveLength(2);
  });

  it('«Kimga»: ustozga faqat oʻz guruhlari va oʻquvchilari, oʻrni bilan', async () => {
    const res = (await w.call('GET', 'tests/whom', w.assistant.token)).json<TestAudienceOptions>();
    expect(res.groups).toEqual([{ id: w.g1, name: 'Kimyo 1', role: 'assistant' }]);
    expect(res.students.map((s) => s.id)).toEqual([one.id]);
    const all = (
      await w.call('GET', 'tests/whom', w.tokens.get('admin')!)
    ).json<TestAudienceOptions>();
    expect(all.groups).toHaveLength(3);
  });

  it('oluvchilar va yuborish auditga yoziladi, kalit yozilmaydi', async () => {
    const test = await give(w.teacher.token, { groupIds: [w.g1], studentIds: [] });
    const rows = await w.db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entity, 'test'), eq(auditLogs.entityId, test.id)));
    expect(rows.map((r) => r.action).sort()).toEqual(['test.online.create', 'test.online.open']);
    expect(JSON.stringify(rows)).not.toMatch(/abcda|expected/u);
  });
});

describe('T-535 kalit oʻquvchi va ota-onaga chiqmaydi (ADR 0013)', () => {
  const KEY = 'dbcad';
  /** Javobda kalit belgisi: `expected`, `keyVersion`, `answers` ichidagi toʻgʻri qator yoki boʻsh boʻlmagan review. */
  const leaks = (body: string) =>
    /expected|keyCount|keyVersion|"correct":"|pointsMilli":\{/u.test(body) || body.includes(KEY);

  it('urinishdan oldin, ishlayotganda, topshirgach va ota-ona ekranlarida', async () => {
    const test = await give(
      w.teacher.token,
      { groupIds: [w.g1], studentIds: [] },
      { key: { text: KEY }, title: 'Sirli' },
    );
    const student = async (m: 'GET' | 'POST' | 'PUT', url: string, body?: object) => {
      const res = await w.call(m, url, one.token, body);
      expect(res.statusCode, url).toBeLessThan(300);
      expect(leaks(res.body), `${url}: ${res.body}`).toBe(false);
    };
    const guardian = async () => {
      for (const url of [
        `guardian/home?studentId=${one.id}`,
        `tests/online/mine?studentId=${one.id}`,
        `grades/students/${one.id}/progress`,
        `results/student?studentId=${one.id}&from=${dayAt(-7)}&to=${dayAt(0)}`,
      ]) {
        const res = await w.call('GET', url, parent.token);
        expect(res.statusCode, `${url} ${res.body}`).toBe(200);
        expect(leaks(res.body), `${url}: ${res.body}`).toBe(false);
      }
    };
    await student('GET', 'tests/online/mine');
    await guardian();
    await student('POST', `tests/${test.id}/attempt`);
    await student('PUT', `tests/${test.id}/attempt/answers`, {
      clientSeq: 1,
      answers: { '1': 'a' },
    });
    await student('GET', `tests/${test.id}/attempt`);
    await guardian();
    await student('POST', `tests/${test.id}/attempt/submit`, {});
    await student('GET', `tests/${test.id}/attempt`);
    await student('GET', 'tests/online/mine');
    await guardian();
    const detail = await w.call(
      'GET',
      `guardian/tests/${test.id}?studentId=${one.id}`,
      parent.token,
    );
    expect(detail.statusCode).toBe(200);
    expect(leaks(detail.body), detail.body).toBe(false);
  });
});
