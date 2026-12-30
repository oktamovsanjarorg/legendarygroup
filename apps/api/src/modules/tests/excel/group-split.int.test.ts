import type { ExcelImportView, RoleCode } from '@lg/contracts';
import {
  closeDb,
  enrollments,
  notifications,
  teacherStudentCodes,
  testResults,
  tests,
  testTargets,
} from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Rows, xlsx } from '../../../test/score-files.js';
import { createTestsWorld, type TestsWorld } from '../../../test/tests-fixture.js';
import { TestResultsNotifier } from '../test-results-notifier.js';
import { ExcelImportService } from './excel-import.service.js';

type Person = TestsWorld['teacher'];
let w: TestsWorld;
let director: { id: string; token: string };
/** G1 — `a`, G2 — `b` (ikkalasi `teacher`niki), G3 — `c` (`stranger`niki). */
const a: Person[] = [];
const b: Person[] = [];
const c: Person[] = [];
let both: Person;
let twin1: Person;
let twin2: Person;

const A = ['Anvarov Aziz', 'Botirov Bahrom', 'Davronov Doston', 'Ergashev Eldor'];
const B = ['Gulomov Gayrat', 'Hamidov Husan', 'Ismoilov Ilhom'];
const C = ['Jalilov Jasur', 'Komilov Kamol'];

beforeAll(async () => {
  w = await createTestsWorld();
  for (const n of A) a.push(await w.student(n, [w.g1]));
  for (const n of B) b.push(await w.student(n, [w.g2]));
  for (const n of C) c.push(await w.student(n, [w.g3]));
  both = await w.student('Ikkiguruh Iroda', [w.g1, w.g2]);
  twin1 = await w.student('Adashev Adham', [w.g1]);
  twin2 = await w.student('Adashev Adham', [w.g2]);
  await code(twin1, 501);
  await code(twin2, 502);
  const token = w.tokens.get('director') ?? '';
  const me = await w.call('GET', 'auth/me', token);
  director = { id: me.json<{ id: string }>().id, token };
});
afterAll(async () => {
  await closeDb(w.db);
  await w.t.close();
});
beforeEach(async () => {
  await w.db.delete(tests);
});

const code = (who: Person, value: number) =>
  w.db
    .update(teacherStudentCodes)
    .set({ code: value })
    .where(eq(teacherStudentCodes.studentId, who.id));
const as = (who: { id: string }, role: RoleCode) => ({ id: who.id, role, sessionId: '', pv: 0 });
const list = (names: readonly string[], from = 10): Rows => [
  ['F.I.Sh', 'Ball'],
  ...names.map((n, i) => [n, from + i]),
];
const upload = async (who: { id: string }, rows: Rows, name = 'blok.xlsx') =>
  w.t.app
    .get(ExcelImportService)
    .upload(
      as(who, who.id === director.id ? 'director' : 'teacher'),
      await xlsx({ Reports: rows }),
      name,
    );
const confirm = (token: string, v: ExcelImportView, body: object = {}) =>
  w.call('POST', `tests/excel/${v.id}/confirm`, token, body);
const save = async (token: string, v: ExcelImportView, body: object = {}) => {
  const res = await confirm(token, v, body);
  expect(res.statusCode, res.body).toBe(201);
  return res.json<ExcelImportView>();
};
const counts = (v: ExcelImportView) => v.groups.map((g) => [g.name, g.count]);
const targets = async () =>
  (await w.db.select().from(testTargets)).map((t) => t.groupId ?? t.studentId).sort();
const scored = async () => (await w.db.select().from(testResults)).map((r) => r.studentId).sort();
const ids = (...people: Person[]) => people.map((p) => p.id).sort();

describe('T-591 BR-35 fayldagi oʻquvchilar oʻz guruhiga', () => {
  it('bir guruh: faqat oʻsha guruh', async () => {
    const v = await upload(w.teacher, list(A));
    expect(v.needs).toBeNull();
    expect(counts(v)).toEqual([['Kimyo 1', 4]]);
    await save(w.teacher.token, v);
    expect(await targets()).toEqual([w.g1]);
  });

  it('ikki guruh (koʻpi va ozi), yarim-yarim: soʻralmaydi, ikkalasiga saqlanadi', async () => {
    for (const names of [
      [...A, B[0]!],
      [...A.slice(0, 2), ...B.slice(0, 2)],
    ]) {
      await w.db.delete(tests);
      const v = await upload(w.teacher, list(names, names.length));
      expect(v).toMatchObject({ needs: null, groupOptions: [] });
      expect(v.preview.suggested).toEqual([]);
      expect(v.preview.matched.every((m) => m.groupName)).toBe(true);
      await save(w.teacher.token, v);
      expect(await targets()).toEqual([w.g1, w.g2].sort());
      expect(await scored()).toHaveLength(names.length);
    }
  });

  it('uch guruh: direktor hammasiga; ota-onalarga faqat tugma bosilganda', async () => {
    const parents = [await w.parentOf(a[0]!.id), await w.parentOf(c[0]!.id)];
    const v = await upload(director, list([...A, ...B.slice(0, 2), ...C]));
    expect(counts(v)).toEqual([
      ['Kimyo 1', 4],
      ['Kimyo 2', 2],
      ['Kimyo 3', 2],
    ]);
    const saved = await save(director.token, v);
    expect(await targets()).toEqual([w.g1, w.g2, w.g3].sort());
    const sent = () => w.db.select().from(notifications);
    expect((await sent()).filter((n) => n.type === 'test_results_published')).toEqual([]);
    await w.t.app.get(TestResultsNotifier).notifyParents(saved.testId ?? '');
    const told = (await sent()).filter((n) => n.type === 'test_results_published');
    expect(told.map((n) => n.userId).sort()).toEqual(parents.map((p) => p.userId).sort());
  });

  it('ikki guruhdagi bola: bitta natija, ota-onaga bir marta, ortiqcha guruh qoʻshilmaydi', async () => {
    const parent = await w.parentOf(both.id);
    const v = await upload(w.teacher, list(['Ikkiguruh Iroda', ...B]));
    expect(counts(v)).toEqual([['Kimyo 2', 4]]);
    const saved = await save(w.teacher.token, v);
    expect(await targets()).toEqual([w.g2]);
    await w.db.delete(tests);
    const mixed = await upload(w.teacher, list([...A, 'Ikkiguruh Iroda', B[0]!], 30));
    const again = await save(w.teacher.token, mixed);
    expect((await scored()).filter((id) => id === both.id)).toHaveLength(1);
    await w.db.delete(notifications);
    const notifier = w.t.app.get(TestResultsNotifier);
    await notifier.notifyParents(again.testId ?? '');
    await notifier.notifyParents(again.testId ?? '');
    const told = await w.db.select().from(notifications);
    expect(told.filter((n) => n.userId === parent.userId)).toHaveLength(1);
    expect(saved.testId).not.toBe(again.testId);
  });

  it('adash ismlar: titul kodi ajratadi; kodsiz — soʻraladi va tanlangani yoziladi', async () => {
    const coded = await upload(w.teacher, [
      ['F.I.Sh', 'Titul kod', 'Ball'],
      ['Adashev Adham', 502, 20],
      [A[0]!, '', 30],
    ]);
    expect(coded.preview.matched.map((m) => m.studentId)).toContain(twin2.id);
    const v = await upload(w.teacher, list(['Adashev Adham', A[0]!, B[0]!], 40));
    const [row] = v.preview.unmatched;
    expect(row?.candidates?.map((x) => [x.studentId, x.groupName]).sort()).toEqual(
      [
        [twin1.id, 'Kimyo 1'],
        [twin2.id, 'Kimyo 2'],
      ].sort(),
    );
    const foreign = { picks: [{ rowNumber: row?.rowNumber, studentId: c[0]!.id }] };
    await save(w.teacher.token, v, foreign);
    expect(await scored()).toEqual(ids(a[0]!, b[0]!));
    const pick = { picks: [{ rowNumber: row?.rowNumber, studentId: twin1.id }] };
    await save(w.teacher.token, v, pick);
    expect(await scored()).toEqual(ids(a[0]!, b[0]!, twin1));
  });

  it('begona ustoz guruhidagi bola saqlanmaydi, sababi aytiladi; qolganlari saqlanadi', async () => {
    const v = await upload(w.teacher, list([...A, C[0]!]));
    expect(v.preview.unmatched.map((u) => [u.rawIdentifier, u.reason, u.groupName])).toEqual([
      [C[0], 'OTHER_TEACHER', undefined],
    ]);
    await save(w.teacher.token, v);
    expect(await scored()).toEqual(ids(...a));
    expect(await targets()).toEqual([w.g1]);
  });
});

describe('T-591 fayl qayta tashlansa', () => {
  const rows = () => list([...A, C[0]!, C[1]!]);

  it('hammasi saqlangan boʻlsa — yangi test ham, takror natija ham yoʻq', async () => {
    const v = await upload(director, rows());
    await save(director.token, v);
    for (const who of [director, w.teacher]) {
      const again = await upload(who, rows());
      expect(again.duplicateOf?.testId).toBe(v.id);
      expect((await confirm(who.token, again)).statusCode).toBe(409);
    }
    expect(await w.db.select().from(tests)).toHaveLength(1);
    expect(await scored()).toHaveLength(6);
  });

  it('avval bir guruh saqlangan: ikkinchi ustoz tashlasa, yetishmagan guruh oʻsha testga qoʻshiladi', async () => {
    const first = await upload(w.teacher, rows());
    await save(w.teacher.token, first);
    const next = await upload(w.stranger, rows());
    expect(next).toMatchObject({ notes: ['ADDS_TO_TEST'], duplicateOf: null });
    expect(next.preview.matched.map((m) => m.studentName)).toEqual(C);
    const saved = await save(w.stranger.token, next);
    expect(saved.testId).toBe(first.id);
    expect(await w.db.select().from(tests)).toHaveLength(1);
    expect(await targets()).toEqual([w.g1, w.g3].sort());
    expect(await scored()).toEqual(ids(...a, ...c));
  });

  it('yangi oʻquvchi keyin topilsa — faqat oʻzi qoʻshiladi', async () => {
    await w.db.delete(enrollments).where(eq(enrollments.studentId, b[2]!.id));
    const file = list([...A, B[2]!], 50);
    const first = await upload(director, file);
    await save(director.token, first);
    await w.call('POST', 'enrollments', w.tokens.get('admin') ?? '', {
      studentId: b[2]!.id,
      groupId: w.g2,
      startDate: '2026-11-01',
    });
    const next = await upload(director, file);
    expect(next.preview.matched.map((m) => m.studentName)).toEqual([B[2]]);
    await save(director.token, next);
    expect(await scored()).toEqual(ids(...a, b[2]!));
    expect(await w.db.select().from(tests)).toHaveLength(1);
  });
});
