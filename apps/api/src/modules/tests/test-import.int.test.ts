import type { ImportPreviewResponse, TestDetailResponse, TestItem } from '@lg/contracts';
import { closeDb, students, teacherStudentCodes, testResults, testTargets } from '@lg/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Rows, type ScannedPupil, scannerRows, xlsx } from '../../test/score-files.js';
import { createTestsWorld, dayAt, type TestsWorld } from '../../test/tests-fixture.js';

let w: TestsWorld;
type Person = TestsWorld['teacher'];
let director: string;
/** G1 (ustozi — teacher), titul kodi bilan. */
const g1: Record<string, Person> = {};
let twin: Person;
let other: Person;
let gone: Person;
let foreign: Person;
let testId: string;

const NAMES = { ali: 'Aliyev Ali', vali: 'Valiyev Vali', sami: 'Samiyev Sami' };
const CODES = { ali: 301, vali: 302, sami: 303 };

beforeAll(async () => {
  w = await createTestsWorld();
  director = w.tokens.get('director') ?? '';
  for (const [k, name] of Object.entries(NAMES)) g1[k] = await w.student(name, [w.g1]);
  await w.student('Karimova Nilufar', [w.g1]);
  twin = await w.student('Karimova Nilufar', [w.g1]);
  other = await w.student('Boshqa Bekzod', [w.g2]);
  gone = await w.student('Ketgan Kamola', [w.g1]);
  const farGone = await w.student('Ketgan Begona', [w.g3]);
  foreign = await w.student('Begona Botir', [w.g3]);
  await w.db
    .update(students)
    .set({ archivedAt: new Date() })
    .where(inArray(students.id, [gone.id, farGone.id]));
  const codes = { ...CODES, twin: 304 };
  for (const [k, code] of Object.entries(codes)) {
    const studentId = k === 'twin' ? twin.id : (g1[k]?.id ?? '');
    await w.db
      .update(teacherStudentCodes)
      .set({ code })
      .where(eq(teacherStudentCodes.studentId, studentId));
  }
});
afterAll(async () => {
  await closeDb(w.db);
  await w.t.close();
});

const newTest = async (token: string) => {
  const body = { groupId: w.g1, title: 'Blok test', date: dayAt(0), maxScore: 30 };
  const res = await w.call('POST', 'tests', token, body);
  expect(res.statusCode, res.body).toBe(201);
  return res.json<TestItem>().id;
};
beforeEach(async () => {
  testId = await newTest(director);
});

const upload = async (token: string, rows: Rows, id = testId) =>
  w.call('POST', `tests/${id}/import-preview`, token, {
    fileBase64: (await xlsx({ Reports: rows })).toString('base64'),
  });
const preview = async (token: string, rows: Rows, id = testId) => {
  const res = await upload(token, rows, id);
  expect(res.statusCode, res.body).toBe(201);
  return res.json<ImportPreviewResponse>();
};
const confirm = (token: string, results: object[], id = testId) =>
  w.call('POST', `tests/${id}/import-confirm`, token, { results });

const pupil = (roll: number, name: string, right: number): ScannedPupil => ({
  roll: String(roll),
  name,
  set: 'A',
  marks: Array.from({ length: 30 }, (_, i) => (i < right ? '+' : '-')),
});

describe('FR-GRD-4, BR-35: titul skaneri fayli', () => {
  it('direktor ochgan testda ham titul kodi tanilari; zid, begona va arxivdagilar jimgina yozilmaydi', async () => {
    const day = dayAt(0).slice(8);
    const month = Number(dayAt(0).slice(5, 7));
    const rows = scannerRows(`${day}.${String(month).padStart(2, '0')} blok`, [
      pupil(301, 'Aliyev Ali', 30), // kod va ism mos
      pupil(999, 'Валиев Вали', 21), // kodi bazada yoʻq, ismi aniq
      pupil(302, 'Samiyev Sami', 18), // kod — Valining kodi, ismi — Sami
      pupil(304, 'Karimova Nilufar', 15), // bir xil ismli ikkitadan kodi mosi
      pupil(777, 'Boshqa Bekzod', 12), // 2-guruhda oʻqiydi
      pupil(778, 'Ketgan Kamola', 9), // arxivda
      pupil(779, 'Umuman Yoʻq', 7),
    ]);
    const p = await preview(director, rows);
    expect(p.matched.map((m) => [m.studentId, m.matchType, m.score])).toEqual([
      [g1['ali']!.id, 'code', 30],
      [g1['vali']!.id, 'exact_name', 21],
      [g1['sami']!.id, 'exact_name', 18],
      [twin.id, 'code', 15],
      [other.id, 'exact_name', 12],
    ]);
    // T-591: boshqa guruhdagi soʻralmaydi — oʻz guruhi bilan qoʻshiladi
    expect(p.matched.at(-1)).toMatchObject({ groupName: 'Kimyo 2', addToTest: true });
    // Ismi aniq, kodi boshqaniki — soʻralmaydi, faylda qanday yozilgani koʻrsatiladi
    expect(p.matched[2]?.check).toEqual({ rawIdentifier: 'Samiyev Sami', code: 302, why: 'code' });
    expect(p.suggested).toEqual([]);
    // Ball ham koʻrinadi: natija yoʻqolib qolmasin
    expect(p.unmatched.map((u) => [u.rawIdentifier, u.reason, u.value])).toEqual([
      ['Ketgan Kamola', 'ARCHIVED', '9'],
      ['Umuman Yoʻq', 'STUDENT_NOT_FOUND', '7'],
    ]);
    expect(p.exam?.title).toContain('blok');
  });

  it('boshqa guruhdagi oʻquvchining guruhi testga qoʻshiladi; qayta yuklash — yangilash', async () => {
    const add = { studentId: other.id, score: 12.5, addToTest: true };
    const refused = await confirm(director, [{ ...add, addToTest: undefined }]);
    expect(refused.json<{ code: string }>().code).toBe('TEST_STUDENT_NOT_IN_GROUP');
    const both = [{ studentId: g1['ali']!.id, score: 20 }, add];
    expect((await confirm(director, both)).statusCode).toBe(201);
    const again = await preview(director, [
      ['F.I.Sh', 'Ball'],
      ['Boshqa Bekzod', 14],
    ]);
    // Endi u ham test oluvchisi — qayta soʻralmaydi
    expect(again.matched.map((m) => m.studentId)).toEqual([other.id]);
    expect((await confirm(director, [{ studentId: other.id, score: 14 }])).statusCode).toBe(201);
    const rows = await w.db.select().from(testResults).where(eq(testResults.testId, testId));
    expect(rows.map((r) => [r.scoreMilli, r.version]).sort()).toEqual([
      [14000n, 2],
      [20000n, 1],
    ]);
    const detail = (await w.call('GET', `tests/${testId}`, director)).json<TestDetailResponse>();
    expect(detail.results).toHaveLength(2);
    const targets = await w.db.select().from(testTargets).where(eq(testTargets.testId, testId));
    expect(targets.map((t) => t.groupId ?? t.studentId).sort()).toEqual([w.g1, w.g2].sort());
  });

  it('arxivdagi oʻquvchi testga qoʻshilmaydi; takror oʻquvchi va yarim yozish yoʻq', async () => {
    const ali = { studentId: g1['ali']!.id, score: 20 };
    const bad = [
      await confirm(director, [ali, { studentId: gone.id, score: 9, addToTest: true }]),
      await confirm(director, [ali, { ...ali, score: 21 }]),
      await confirm(director, [ali, { studentId: other.id, score: 31, addToTest: true }]),
    ];
    expect(bad.map((r) => r.statusCode)).toEqual([404, 400, 400]);
    const rows = await w.db.select().from(testResults).where(eq(testResults.testId, testId));
    expect(rows).toEqual([]);
    const targets = await w.db.select().from(testTargets).where(eq(testTargets.testId, testId));
    expect(targets).toHaveLength(1);
  });
});

describe('FR-GRD-4: ustoz roli', () => {
  it('oʻz testiga oʻz oʻquvchisini qoʻshadi; begona ustoz oʻquvchisi oshkor boʻlmaydi', async () => {
    const own = await newTest(w.teacher.token);
    const rows: Rows = [
      ['№', 'F.I.Sh', 'Natija'],
      [1, 'Aliyev Ali', '25,5'],
      [2, 'Boshqa Bekzod', 20],
      [3, 'Begona Botir', 10],
      [4, 'Ketgan Kamola', 9],
      [5, 'Ketgan Begona', 8],
    ];
    const p = await preview(w.teacher.token, rows, own);
    expect(p.matched.map((m) => [m.score, m.groupName])).toEqual([
      [25.5, 'Kimyo 1'],
      [20, 'Kimyo 2'],
    ]);
    expect(p.suggested).toEqual([]);
    expect(p.unmatched.map((u) => [u.reason, u.groupName])).toEqual([
      ['OTHER_TEACHER', undefined],
      ['ARCHIVED', 'Kimyo 1'],
      ['STUDENT_NOT_FOUND', undefined],
    ]);
    const steal = [{ studentId: foreign.id, score: 10, addToTest: true }];
    expect((await confirm(w.teacher.token, steal, own)).statusCode).toBe(404);
  });

  it('testni oʻzi ochmagan ustoz ham oʻzining boshqa guruhini qoʻsha oladi', async () => {
    const rows: Rows = [
      ['F.I.Sh', 'Ball'],
      ['Boshqa Bekzod', 20],
    ];
    const p = await preview(w.teacher.token, rows);
    expect(p.matched[0]).toMatchObject({ groupName: 'Kimyo 2', addToTest: true });
    const res = await confirm(w.teacher.token, [
      { studentId: other.id, score: 20, addToTest: true },
    ]);
    expect(res.statusCode, res.body).toBe(201);
    const targets = await w.db.select().from(testTargets).where(eq(testTargets.testId, testId));
    expect(targets.map((t) => t.groupId).sort()).toEqual([w.g1, w.g2].sort());
  });

  it('forbidden: oʻquvchi — 403, begona ustoz — 404', async () => {
    const rows: Rows = [['F.I.Sh', 'Ball']];
    expect((await upload(g1['ali']!.token, rows)).statusCode).toBe(403);
    expect((await upload(w.stranger.token, rows)).statusCode).toBe(404);
  });
});

describe('BR-34, BR-35: fayldagi xato qatorlar', () => {
  it('maksimumdan katta, yozilmagan va notoʻgʻri ball; ikki marta yozilgan oʻquvchi', async () => {
    const p = await preview(director, [
      ['F.I.Sh', 'Ball'],
      ['Aliyev Ali', 30.5],
      ['Valiyev Vali', ''],
      ['Samiyev Sami', 'kelmadi'],
      ['Karimova Nilufar', 10],
    ]);
    expect(p.matched).toEqual([]);
    expect(p.unmatched.map((u) => [u.reason, u.value])).toEqual([
      ['INVALID_SCORE', '30.5'],
      ['NO_SCORE', undefined],
      ['INVALID_SCORE', 'kelmadi'],
      ['AMBIGUOUS_NAME', '10'],
    ]);
    const twice = await preview(director, [
      ['F.I.Sh', 'Ball'],
      ['Aliyev Ali', 10],
      ['Ali Aliyev', 12],
      ['Valiyev Vali', 7],
      ['Valiyev Vali', 7],
    ]);
    expect(twice.matched.map((m) => m.score)).toEqual([7]);
    expect(twice.unmatched.map((u) => u.reason)).toEqual([
      'DUPLICATE_STUDENT',
      'DUPLICATE_STUDENT',
    ]);
  });

  it('boshqa guruh oʻquvchilari oʻz guruhi bilan qoʻshiladi; saqlashdan oldin guruhi aytiladi', async () => {
    const more = ['Birinchi Bola', 'Ikkinchi Bola'];
    for (const name of more) await w.student(name, [w.g2]);
    const rows: Rows = [['F.I.Sh', 'Ball'], ...['Boshqa Bekzod', ...more].map((n) => [n, 5])];
    const p = await preview(director, rows);
    expect(p.unmatched).toEqual([]);
    expect(p.matched.map((m) => [m.groupName, m.addToTest])).toEqual(
      Array(3).fill(['Kimyo 2', true]),
    );
  });

  it('ustun topilmasa — 400 va tushunarli matn (500 emas)', async () => {
    const res = await upload(director, [
      ['F.I.Sh', 'Telefon'],
      ['Aliyev Ali', 901234567],
    ]);
    expect(res.statusCode).toBe(400);
    expect(res.json<{ code: string; message: string }>()).toMatchObject({
      code: 'TEST_FILE_NO_SCORE',
      message: 'Ball ustuni topilmadi, namuna fayldan foydalaning.',
    });
  });
});
