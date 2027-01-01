import type { OnlineSection, RoleCode } from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  notifications,
  seed,
  students,
  testResults,
} from '@lg/db';
import { and, eq, sql } from 'drizzle-orm';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { linkParentOnBot } from '../../test/parent-link.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { attachPaper } from '../../test/test-paper.js';
import { TestResultsNotifier } from './test-results-notifier.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let admin: string;
let teacher: string;
let pupil: string;
let parent: string;
let pupilId: string;
let groupId: string;

type Method = 'GET' | 'POST' | 'PUT';
const call = (method: Method, url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const get = async <T>(url: string, token: string): Promise<T> => {
  const r = await call('GET', url, token);
  expect(r.statusCode, `${url}: ${r.body}`).toBe(200);
  return r.json<T>();
};
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;

const block = (id: string, from: number, to: number, pointsMilli: string): OnlineSection => ({
  id,
  from,
  to,
  pointsMilli,
});

/** DTM testi: oʻquvchi birinchi `right` ta savolga toʻgʻri javob beradi; soʻng eʼlon qilinadi. */
async function dtmTest(sections: OnlineSection[], right: number): Promise<string> {
  const n = sections.at(-1)!.to;
  const id = idOf(
    await call('POST', 'tests/online', teacher, {
      groupId,
      title: `DTM ${n}`,
      date: '2026-12-13',
      questionCount: n,
      scale: 'dtm189',
      sections,
    }),
  );
  await call('PUT', `tests/${id}/key`, teacher, { text: 'a'.repeat(n) });
  await attachPaper(db, id);
  expect((await call('POST', `tests/${id}/open`, teacher)).statusCode).toBe(201);
  await call('POST', `tests/${id}/attempt`, pupil);
  const answers = Object.fromEntries(
    Array.from({ length: n }, (_, i) => [String(i + 1), i < right ? 'a' : 'b']),
  );
  await call('PUT', `tests/${id}/attempt/answers`, pupil, { clientSeq: 1, answers });
  expect((await call('POST', `tests/${id}/attempt/submit`, pupil, {})).statusCode).toBe(201);
  expect((await call('POST', `tests/${id}/publish`, teacher)).statusCode).toBe(201);
  await t.app.get(TestResultsNotifier).notifyParents(id);
  return id;
}

/** Bir natijani hamma tomondan oʻqiydi: ball, maksimum, foiz. */
async function everyView(testId: string) {
  type Detail = { maxScore: number; results: { score: number; percentage: number }[] };
  type Attempt = { score: { rawMilli: string; maxMilli: string; percent: number } };
  type Child = { rawMilli: string; maxMilli: string; percent: number };
  type Row = { testId: string; score: number; maxScore: number; percent: number };
  type Report = { test: { maxScore: number }; rows: { score: number; pct: number }[] };
  type Student = {
    groups: { tests: { id: string; score: number; maxScore: number; pct: number }[] }[];
  };
  const detail = await get<Detail>(`tests/${testId}`, teacher);
  const report = await get<Report>(`results/test?testId=${testId}`, teacher);
  const attempt = (await get<Attempt>(`tests/${testId}/attempt`, pupil)).score;
  const child = await get<Child>(`guardian/tests/${testId}?studentId=${pupilId}`, parent);
  const progress = await get<{ testResults: Row[] }>(`grades/students/${pupilId}/progress`, parent);
  const own = progress.testResults.find((x) => x.testId === testId)!;
  const history = await get<{ testId: string; score: number; percentage: number }[]>(
    `tests/student/${pupilId}`,
    teacher,
  );
  const past = history.find((x) => x.testId === testId)!;
  const full = await get<Student>(
    `results/student?studentId=${pupilId}&from=2026-12-01&to=2026-12-31`,
    parent,
  );
  const line = full.groups.flatMap((g) => g.tests).find((x) => x.id === testId)!;
  const sent = await db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.type, 'test_results_published'),
        sql`${notifications.dedupeKey} like ${`%${testId}%`}`,
      ),
    );
  const milli = (v: { rawMilli: string; maxMilli: string; percent: number }) => [
    Number(v.rawMilli) / 1000,
    Number(v.maxMilli) / 1000,
    v.percent,
  ];
  return {
    views: {
      ustoz: [detail.results[0]!.score, detail.maxScore, detail.results[0]!.percentage],
      hisobot: [report.rows[0]!.score, report.test.maxScore, report.rows[0]!.pct],
      oquvchi: milli(attempt),
      otaOna: milli(child),
      progress: [own.score, own.maxScore, own.percent],
      tarix: [past.score, detail.maxScore, past.percentage],
      toliqHisobot: [line.score, line.maxScore, line.pct],
    },
    bot: sent.map((s) => s.body),
  };
}

const allSame = (views: object, expected: [number, number, number]) =>
  expect(views).toEqual(Object.fromEntries(Object.keys(views).map((k) => [k, expected])));

/** Sanalar 2026-yil oxiriga bogʻlangan — «bugun» muzlatiladi, aks holda yangi oy/yilda yiqiladi. */
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T10:00:00+05:00') });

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
      name: 'Matematika',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    }),
  );
  const roomId = idOf(await call('POST', 'rooms', admin, { name: 'Xona 3', capacity: 20 }));
  groupId = idOf(
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'DTM-01',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
  pupilId = idOf(
    await call('POST', 'students', admin, { fullName: 'Sinov Oʻquvchi', phone: '+998931230301' }),
  );
  await call('POST', 'enrollments', admin, {
    studentId: pupilId,
    groupId,
    startDate: '2026-11-01',
  });
  const userId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId }).where(eq(students.id, pupilId));
  pupil = await tokenFor(t, db, userId, 'student');
  const p = await linkParentOnBot(db, pupilId);
  parent = await tokenFor(t, db, p.userId, 'guardian');
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('BR-41: DTM bali, maksimumi va foizi hamma joyda bir xil', () => {
  it('12 savol × 3,1: 15.5 / 37.2, 41.7% — ustoz, oʻquvchi, ota-ona va botda', async () => {
    const id = await dtmTest([block('a', 1, 12, '3100')], 5);
    const { views, bot } = await everyView(id);
    allSame(views, [15.5, 37.2, 41.7]);
    expect(bot).toHaveLength(1);
    expect(bot[0]).toContain('15,5/37,2 ball');
    const list = await get<{ id: string; maxScore: number }[]>(`tests?groupId=${groupId}`, teacher);
    expect(list.find((x) => x.id === id)?.maxScore).toBe(37.2);
    // Saqlangan qiymatlar oʻzgarmagan: butun ball va yuqoriga yaxlitlangan maksimum
    const [row] = await db.select().from(testResults).where(eq(testResults.testId, id));
    expect(row).toMatchObject({ score: 15, scoreMilli: 15500n });
  });

  it('90 savollik DTM (189 ball): oʻquvchi natijasi oʻzgarmagan, qolganlar unga teng', async () => {
    const sections = [
      block('a', 1, 30, '3100'),
      block('b', 31, 60, '2100'),
      block('c', 61, 90, '1100'),
    ];
    const id = await dtmTest(sections, 31);
    const { views, bot } = await everyView(id);
    // 30 × 3,1 + 1 × 2,1 = 95,1; 95,1 / 189 = 50,3%
    allSame(views, [95.1, 189, 50.3]);
    expect(bot[0]).toContain('95,1/189 ball');
  });

  it('90 savol, hammasi toʻgʻri: 189 / 189, 100%', async () => {
    const id = await dtmTest(
      [block('a', 1, 30, '3100'), block('b', 31, 60, '2100'), block('c', 61, 90, '1100')],
      90,
    );
    const { views, bot } = await everyView(id);
    allSame(views, [189, 189, 100]);
    expect(bot[0]).toContain('189/189 ball');
  });

  it('jurnal, oʻrtacha va fayl: aniq ball; qoʻlda qayta kiritilgan ball eski kasr bilan bosilmaydi', async () => {
    const id = await dtmTest([block('a', 1, 12, '3100')], 5);
    type Journal = { tests: { id: string; maxScore: number }[]; students: { scores: number[] }[] };
    const url = `results/journal?groupId=${groupId}&from=2026-12-01&to=2026-12-31`;
    const journal = await get<Journal>(url, teacher);
    const at = journal.tests.findIndex((x) => x.id === id);
    expect(journal.tests[at]?.maxScore).toBe(37.2);
    expect(journal.students[0]?.scores[at]).toBe(15.5);
    const file = await call('POST', 'results/file', teacher, {
      format: 'excel',
      request: { report: 'test', query: { testId: id } },
    });
    expect(file.statusCode, file.body).toBe(200);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(file.rawPayload as unknown as ExcelJS.Buffer);
    const values: unknown[] = [];
    book.eachSheet((w) => w.eachRow((r) => r.eachCell((c) => values.push(c.value))));
    expect(values).toContain(15.5);
    const stats = await get<{ id: string; averagePercent: number }[]>('tests/mine', teacher);
    expect(stats.find((x) => x.id === id)?.averagePercent).toBe(41.7);
    // 2026-12-30 gacha qoʻlda/Excel yozuvi `score_milli`ga tegmasdi: oʻsha qatorlarda butun ball koʻrinadi
    await db.update(testResults).set({ score: 20 }).where(eq(testResults.testId, id));
    const after = await get<{ results: { score: number }[] }>(`tests/${id}`, teacher);
    expect(after.results[0]?.score).toBe(20);
  });
});
