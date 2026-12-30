import type { ImportPreviewResponse, TestDetailResponse, TestItem } from '@lg/contracts';
import { closeDb, notifications, testResults } from '@lg/db';
import { eq } from 'drizzle-orm';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestsWorld, dayAt, type TestsWorld } from '../../test/tests-fixture.js';
import { TestResultsNotifier } from './test-results-notifier.js';

let w: TestsWorld;
type Person = TestsWorld['teacher'];
let ali: Person;
let parent: Person;

beforeAll(async () => {
  w = await createTestsWorld();
  ali = await w.student('Aliyev Ali', [w.g1]);
  await w.student('Valiyev Vali', [w.g1]);
  parent = await w.parentOf(ali.id);
});
afterAll(async () => {
  await closeDb(w.db);
  await w.t.close();
});

const ok = async <T>(res: ReturnType<TestsWorld['call']>): Promise<T> => {
  const r = await res;
  expect(r.statusCode, r.body).toBeLessThan(300);
  return r.json<T>();
};
const paperTest = async () =>
  (
    await ok<TestItem>(
      w.call('POST', 'tests', w.teacher.token, {
        groupId: w.g1,
        title: 'DTM sinov',
        date: dayAt(0),
        maxScore: 189,
        sections: [{ name: 'Kimyo', maxScore: 93 }],
      }),
    )
  ).id;
const fileOf = async (rows: ExcelJS.CellValue[][]) => {
  const book = new ExcelJS.Workbook();
  book.addWorksheet('Natijalar').addRows(rows);
  return { fileBase64: Buffer.from(await book.xlsx.writeBuffer()).toString('base64') };
};
const header = ['Oʻquvchi kodi', 'F.I.Sh', 'Umumiy ball (maks. 189)', 'Kimyo (maks. 93)'];

describe('BR-41: qogʻoz testning kasrli bali aynan saqlanadi', () => {
  it('Excel: «56,5», 56.5 va formula — 56 ga qirqilmaydi; boʻlim bali ham', async () => {
    const id = await paperTest();
    const body = await fileOf([
      header,
      ['', 'Aliyev Ali', '56,5', '31.1'],
      ['', 'Valiyev Vali', { formula: 'D3*2', result: 62.199999999999996 }, 31.1],
    ]);
    const url = `tests/${id}/import-preview`;
    const p = await ok<ImportPreviewResponse>(w.call('POST', url, w.teacher.token, body));
    expect(p.matched.map((m) => [m.score, m.sectionScores[0]?.score])).toEqual([
      [56.5, 31.1],
      [62.2, 31.1],
    ]);
    const results = p.matched.map(({ studentId, score, sectionScores }) => ({
      studentId,
      score,
      sectionScores,
    }));
    await ok(w.call('POST', `tests/${id}/import-confirm`, w.teacher.token, { results }));
    const detail = await ok<TestDetailResponse>(w.call('GET', `tests/${id}`, w.teacher.token));
    expect(detail.results.map((r) => r.score).sort()).toEqual([56.5, 62.2]);
    expect(detail.results.find((r) => r.studentId === ali.id)?.percentage).toBe(29.9);
  });

  it('qoʻlda kiritilgan kasr ustozda, oʻquvchida, ota-onada va botda bir xil; qayta yozilsa yangisi', async () => {
    const id = await paperTest();
    const save = (score: number) =>
      w.call('POST', `tests/${id}/results`, w.teacher.token, {
        results: [{ studentId: ali.id, score }],
      });
    await ok(save(56.25));
    await ok(save(56));
    const [row] = await w.db.select().from(testResults).where(eq(testResults.testId, id));
    expect(row).toMatchObject({ score: 56, scoreMilli: 56000n });
    await ok(save(120.75));
    expect((await save(189.5)).statusCode).toBe(400);
    expect((await save(56.12345)).statusCode).toBe(400);

    await ok(w.call('POST', `tests/${id}/publish`, w.teacher.token, {}));
    await w.t.app.get(TestResultsNotifier).notifyParents(id);
    const sent = await w.db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, parent.userId));
    expect(sent.map((n) => n.body).join()).toContain('120,75/189 ball');
    type Student = { groups: { tests: { id: string; score: number; pct: number }[] }[] };
    const url = `results/student?studentId=${ali.id}&from=${dayAt(-1)}&to=${dayAt(1)}`;
    for (const token of [w.teacher.token, parent.token, ali.token]) {
      const r = await ok<Student>(w.call('GET', url, token));
      const mine = r.groups.flatMap((g) => g.tests).find((x) => x.id === id);
      expect(mine).toMatchObject({ score: 120.75, pct: 63.9 });
    }
    const file = await w.call('POST', 'results/file', w.teacher.token, {
      format: 'excel',
      request: { report: 'test', query: { testId: id } },
    });
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(file.rawPayload as unknown as ExcelJS.Buffer);
    const values: unknown[] = [];
    book.eachSheet((s) => s.eachRow((r) => r.eachCell((c) => values.push(c.value))));
    expect(values).toContain(120.75);
  });
});
