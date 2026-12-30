import type {
  ExcelImportView,
  ImportPreviewResponse,
  RoleCode,
  TestDetailResponse,
  TestRaschView,
  UpdateExcelImportRequest,
} from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  notifications,
  students,
  teacherStudentCodes,
  testAttempts,
  tests,
  testTargets,
} from '@lg/db';
import { and, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Rows, type ScannedPupil, scannerRows, xlsx } from '../../../test/score-files.js';
import { createTestsWorld, dayAt, type TestsWorld } from '../../../test/tests-fixture.js';
import { ExcelImportService } from './excel-import.service.js';

type Person = TestsWorld['teacher'];
let w: TestsWorld;
let director: { id: string; token: string };
const g1: Person[] = [];
let other: Person;
let gone: Person;
let foreign: Person;

const NAMES = ['Aliyev Ali', 'Valiyev Vali', 'Samiyev Sami', 'Qodirov Hasan', 'Olimova Oydin'];
const CODES = [301, 302, 303, 304, 305];

beforeAll(async () => {
  w = await createTestsWorld();
  for (const name of NAMES) g1.push(await w.student(name, [w.g1]));
  other = await w.student('Boshqa Bekzod', [w.g2]);
  gone = await w.student('Ketgan Kamola', [w.g1]);
  foreign = await w.student('Begona Botir', [w.g3]);
  await w.db.update(students).set({ archivedAt: new Date() }).where(eq(students.id, gone.id));
  for (const [i, code] of CODES.entries())
    await w.db
      .update(teacherStudentCodes)
      .set({ code })
      .where(eq(teacherStudentCodes.studentId, g1[i]?.id ?? ''));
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

const as = (who: { id: string }, role: RoleCode) => ({ id: who.id, role, sessionId: '', pv: 0 });
const imports = () => w.t.app.get(ExcelImportService);
const upload = async (who: { id: string }, rows: Rows, name = 'natija.xlsx', sheet = 'Reports') =>
  imports().upload(
    as(who, who.id === director.id ? 'director' : 'teacher'),
    await xlsx({ [sheet]: rows }),
    name,
  );
const view = async (r: ReturnType<TestsWorld['call']>, status = 200) => {
  const res = await r;
  expect(res.statusCode, res.body).toBe(status);
  return res.json<ExcelImportView>();
};
const save = (token: string, id: string, accept: number[] = []) =>
  view(w.call('POST', `tests/excel/${id}/confirm`, token, { accept }), 201);
const patch = (token: string, id: string, body: UpdateExcelImportRequest) =>
  w.call('PATCH', `tests/excel/${id}`, token, body);

/** Har oʻquvchi har xil natija bilan: 30 savol, varianti ham har xil. */
const scanned = (list: [number, string][]): ScannedPupil[] =>
  list.map(([roll, name], i) => ({
    roll: String(roll),
    name,
    set: 'ABCD'[i % 4] as 'A',
    marks: Array.from({ length: 30 }, (_, q) => ((q * 7 + i * 5) % 11 < 4 + (i % 5) ? '+' : '-')),
  }));
const four = () => five().slice(0, 4);
const five = (): [number, string][] => NAMES.map((n, i) => [CODES[i] ?? 0, n]);

describe('T-586 titul skaneri fayli: oʻqish → saqlash → Rasch', () => {
  const day = `${Number(dayAt(-3).slice(8))}.${dayAt(-3).slice(5, 7)}.${dayAt(-3).slice(0, 4)}`;
  const messy = () =>
    scannerRows(`Sinov ${day}`, [
      ...scanned(four()),
      ...scanned([
        [777, 'Boshqa Bekzod'], // 2-guruhda
        [778, 'Ketgan Kamola'], // arxivda
        [305, 'Noma Lumov'], // Oydinning kodi, ismi begona
      ]),
    ]);

  it('guruh, nom va sana oʻzi topiladi; noaniq ism, begona guruh va arxiv jimgina yozilmaydi', async () => {
    const v = await upload(w.teacher, messy());
    expect(v).toMatchObject({
      status: 'pending',
      kind: 'marks',
      questionCount: 30,
      maxScore: 30,
      title: `Sinov ${day}`,
      date: dayAt(-3),
      groups: [
        { id: w.g1, name: 'Kimyo 1', count: 4 },
        { id: w.g2, name: 'Kimyo 2', count: 1 },
      ],
      needs: null,
      notes: [],
      duplicateOf: null,
    });
    expect(v.preview.matched.map((m) => m.studentName)).toEqual([
      ...NAMES.slice(0, 4),
      'Boshqa Bekzod',
    ]);
    expect(v.preview.suggested.map((s) => [s.rawIdentifier, s.why])).toEqual([
      ['Noma Lumov', 'name'],
    ]);
    expect(v.preview.unmatched.map((u) => [u.rawIdentifier, u.reason])).toEqual([
      ['Ketgan Kamola', 'ARCHIVED'],
    ]);
    // Saqlanmaguncha hech narsa yozilmaydi
    expect(await w.db.select().from(tests)).toEqual([]);
  });

  it('saqlash: test bitta, natija va Rasch onlayn testdagi bilan bir xil; hech kimga xabar ketmaydi', async () => {
    const v = await upload(w.teacher, messy());
    const saved = await save(w.teacher.token, v.id);
    const testId = saved.testId ?? '';
    expect(saved.status).toBe('saved');
    // Yozilmaganlar yoʻqolmaydi — keyin tasdiqlash mumkin
    expect(saved.preview.matched).toEqual([]);
    expect(saved.preview.suggested).toHaveLength(1);
    const own = (
      await w.call('GET', `tests/${testId}/rasch`, w.teacher.token)
    ).json<TestRaschView>();
    // Rasch hamma saqlanganlar boʻyicha — ikkala guruh birga
    expect(own).toMatchObject({ ready: true, state: 'ok', attempts: 5, preliminary: true });

    // Xuddi shu natijalar onlayn topshirilsa
    const right = [...scanned(four()), ...scanned([[777, 'Boshqa Bekzod']])];
    const online = await w.give(w.teacher.token, {
      targets: { groupIds: [w.g1, w.g2], studentIds: [] },
      questionCount: 30,
      key: { text: 'a'.repeat(30) },
    });
    const onlineId = online.json<{ id: string }>().id;
    for (const [i, p] of right.entries())
      await w.solve(
        onlineId,
        [...g1.slice(0, 4), other][i]?.token ?? '',
        p.marks.map((m) => (m === '+' ? 'a' : 'b')).join(''),
      );
    const theirs = (
      await w.call('GET', `tests/${onlineId}/rasch`, w.teacher.token)
    ).json<TestRaschView>();
    expect(own.students).toEqual(theirs.students);

    const [row] = await w.db.select().from(tests).where(eq(tests.id, testId));
    expect(row).toMatchObject({ status: 'draft', mode: 'online', publishedAt: null });
    const told = await w.db.select().from(notifications);
    expect(told.filter((n) => JSON.stringify(n.payload).includes(testId))).toEqual([]);
    const audit = await w.db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, testId), eq(auditLogs.action, 'test.excel_import')));
    expect(audit).toHaveLength(1);
  });

  it('keyin tasdiqlangan qator shu testga qoʻshiladi; ikkala guruh testda', async () => {
    const v = await upload(w.teacher, messy());
    await save(w.teacher.token, v.id);
    const row = v.preview.suggested[0]?.rowNumber ?? 0;
    const after = await save(w.teacher.token, v.id, [row]);
    expect(after.preview.suggested).toEqual([]);
    expect(await w.db.select().from(testAttempts)).toHaveLength(6);
    const targets = await w.db.select().from(testTargets);
    expect(targets.map((t) => t.groupId).sort()).toEqual([w.g1, w.g2].sort());
    expect(await w.db.select().from(tests)).toHaveLength(1);
  });
});

describe('T-586 takror fayl', () => {
  const rows = () => scannerRows('Takror sinovi', scanned(five()));

  it('fayl ikki marta kelsa yoki tugma ikki marta bosilsa — bitta test', async () => {
    const first = await upload(w.teacher, rows());
    // Saqlanmagan fayl qayta kelsa — oʻsha qoralama davom etadi
    expect((await upload(w.teacher, rows(), 'boshqa nom.xlsx')).id).toBe(first.id);
    await Promise.all([save(w.teacher.token, first.id), save(w.teacher.token, first.id)]);
    const again = await upload(w.teacher, rows());
    expect(again.duplicateOf).toEqual({ testId: first.id, title: 'Takror sinovi' });
    const refused = await w.call('POST', `tests/excel/${again.id}/confirm`, w.teacher.token, {});
    expect(refused.json<{ code: string }>().code).toBe('EXCEL_IMPORT_DUPLICATE');
    // Boshqa xodim yuborsa ham
    expect((await upload(director, rows())).duplicateOf?.testId).toBe(first.id);
    expect(await w.db.select().from(tests)).toHaveLength(1);
  });

  it('tuzatilgan fayl (oʻsha guruh, nom va sana) — yangi test emas, natijalar yangilanadi', async () => {
    const v = await upload(w.teacher, rows());
    await save(w.teacher.token, v.id);
    const fixed = scanned(five());
    fixed[0]!.marks = fixed[0]!.marks.map(() => '+');
    const next = await upload(w.teacher, scannerRows('Takror sinovi', fixed));
    expect(next.notes).toEqual(['UPDATES_TEST']);
    const saved = await save(w.teacher.token, next.id);
    expect(saved.testId).toBe(v.id);
    const detail = (
      await w.call('GET', `tests/${v.id}`, w.teacher.token)
    ).json<TestDetailResponse>();
    expect(detail.results.find((r) => r.studentId === g1[0]?.id)?.score).toBe(30);
  });
});

describe('T-586 umumiy ball va variant javoblari', () => {
  it('umumiy ball: oddiy test, Rasch yoʻq; eng yuqori ball taxmin qilingani aytiladi va oʻzgaradi', async () => {
    const v = await upload(
      w.teacher,
      [['F.I.Sh', 'Ball'], ...NAMES.map((n, i) => [n, 40 + i * 10.5])],
      'Kimyo blok.xlsx',
    );
    expect(v).toMatchObject({
      kind: 'scores',
      title: 'Kimyo blok',
      date: dayAt(0),
      maxScore: 100,
      notes: ['MAX_GUESSED'],
      average: 61,
      best: 82,
    });
    const next = await view(patch(w.teacher.token, v.id, { maxScore: 189, title: 'Blok 189' }));
    expect(next).toMatchObject({ maxScore: 189, title: 'Blok 189', notes: [] });
    await save(w.teacher.token, v.id);
    const [row] = await w.db.select().from(tests);
    expect(row).toMatchObject({ mode: 'offline', maxScore: 189, title: 'Blok 189' });
    expect((await w.call('GET', `tests/${v.id}/rasch`, w.teacher.token)).statusCode).toBe(404);
  });

  it('a/b/c/d, kalit yoʻq: soʻraladi; notoʻgʻri kalit rad etiladi, mos testdan olish mumkin', async () => {
    const rows: Rows = [
      ['F.I.Sh', 1, 2, 3, 4, 5],
      ...NAMES.map((n, i) => [n, ...'abcda'.slice(0, i + 1).padEnd(5)]),
    ];
    const v = await upload(w.teacher, rows, 'Alkanlar.xlsx');
    expect(v).toMatchObject({ kind: 'answers', needs: 'key', keyTests: [] });
    const early = await w.call('POST', `tests/excel/${v.id}/confirm`, w.teacher.token, {});
    expect(early.json<{ code: string }>().code).toBe('EXCEL_IMPORT_NOT_READY');
    const bad = await patch(w.teacher.token, v.id, { key: 'abc' });
    expect(bad.json<{ code: string }>().code).toBe('KEY_INVALID');

    const given = await w.give(w.teacher.token, { targets: { groupIds: [w.g1], studentIds: [] } });
    const source = given.json<{ id: string }>().id;
    const asked = await view(w.call('GET', `tests/excel/${v.id}`, w.teacher.token));
    expect(asked.keyTests.map((t) => t.id)).toEqual([source]);
    const ready = await view(patch(w.teacher.token, v.id, { keyTestId: source }));
    expect(ready.needs).toBeNull();
    expect(ready.preview.matched.map((m) => m.score)).toEqual([1, 2, 3, 4, 5]);
    const saved = await save(w.teacher.token, v.id);
    const rasch = await w.call('GET', `tests/${saved.testId}/rasch`, w.teacher.token);
    expect(rasch.json<TestRaschView>().students).toHaveLength(5);
  });
});

describe('T-586 ilovada «Excel fayldan yuklash»', () => {
  const paper = async () => {
    const res = await w.call('POST', 'tests', w.teacher.token, {
      groupId: w.g1,
      title: 'Ilovadagi test',
      date: dayAt(-1),
      maxScore: 100,
      sections: [],
    });
    expect(res.statusCode, res.body).toBe(201);
    return res.json<{ id: string }>().id;
  };
  const preview = async (id: string, rows: Rows) => {
    const fileBase64 = (await xlsx({ Reports: rows })).toString('base64');
    const res = await w.call('POST', `tests/${id}/import-preview`, w.teacher.token, { fileBase64 });
    expect(res.statusCode, res.body).toBeLessThan(300);
    return res.json<ImportPreviewResponse>();
  };

  it('savolli fayl shu testning oʻziga yoziladi: nomi va sanasi testniki, Rasch chiqadi', async () => {
    const id = await paper();
    const { importId = '' } = await preview(id, scannerRows('Fayldagi nom', scanned(five())));
    const v = await view(w.call('GET', `tests/excel/${importId}`, w.teacher.token));
    expect(v).toMatchObject({ title: 'Ilovadagi test', date: dayAt(-1), kind: 'marks' });
    expect((await save(w.teacher.token, importId)).testId).toBe(id);
    const rows = await w.db.select().from(tests);
    expect(rows.map((r) => [r.id, r.mode, r.questionCount])).toEqual([[id, 'online', 30]]);
    const rasch = await w.call('GET', `tests/${id}/rasch`, w.teacher.token);
    expect(rasch.json<TestRaschView>().students).toHaveLength(5);
  });

  it('faqat umumiy ball boʻlsa yoki testda ball bor boʻlsa — avvalgi yoʻl', async () => {
    const id = await paper();
    const plain = await preview(id, [['F.I.Sh', 'Ball'], ...NAMES.map((n) => [n, 50])]);
    expect(plain.importId).toBeUndefined();
    expect(plain.matched).toHaveLength(5);
    await w.call('POST', `tests/${id}/results`, w.teacher.token, {
      results: [{ studentId: g1[0]?.id, score: 5, sectionScores: [] }],
    });
    const again = await preview(id, scannerRows('Fayldagi nom', scanned(five())));
    expect(again.importId).toBeUndefined();
  });
});

describe('T-586 ruxsat', () => {
  const mixed = () => scannerRows('Ruxsat', scanned([[901, 'Begona Botir'], ...five()]));

  it('ustoz begona guruh oʻquvchisini ham, guruhini ham koʻrmaydi; direktor — koʻradi', async () => {
    const mine = await upload(w.teacher, mixed());
    expect(mine.groups.map((g) => g.id)).toEqual([w.g1]);
    expect(mine.preview.unmatched.map((u) => [u.rawIdentifier, u.reason, u.groupName])).toEqual([
      ['Begona Botir', 'OTHER_TEACHER', undefined],
    ]);
    const theirs = await patch(w.teacher.token, mine.id, { groupIds: [w.g3] });
    expect(theirs.statusCode).toBe(404);
    const nobody = await upload(w.stranger, scannerRows('Ruxsat', scanned(five())));
    expect(nobody).toMatchObject({ needs: 'students', groups: [], duplicateOf: null });
    const all = await upload(director, mixed());
    expect(all.preview.matched.map((m) => m.studentId)).toContain(foreign.id);
    expect(all.groups.map((g) => g.id).sort()).toEqual([w.g1, w.g3].sort());
  });

  it('boshqa xodimning fayli — 404; ota-ona, oʻquvchi va moliyachi — 403', async () => {
    const v = await upload(w.teacher, mixed());
    for (const token of [w.stranger.token, director.token]) {
      expect((await w.call('GET', `tests/excel/${v.id}`, token)).statusCode).toBe(404);
      expect((await patch(token, v.id, { title: 'x' })).statusCode).toBe(404);
      const res = await w.call('POST', `tests/excel/${v.id}/confirm`, token, {});
      expect(res.statusCode).toBe(404);
    }
    for (const role of ['guardian', 'student', 'cashier'] as RoleCode[]) {
      const token = w.tokens.get(role);
      if (!token) continue;
      expect((await w.call('GET', `tests/excel/${v.id}`, token)).statusCode).toBe(403);
      expect((await patch(token, v.id, { title: 'x' })).statusCode).toBe(403);
      const res = await w.call('POST', `tests/excel/${v.id}/confirm`, token, {});
      expect(res.statusCode).toBe(403);
    }
  });

  it('ismsiz faylda guruhlar teng boʻlsa — qaysi biri ekani soʻraladi', async () => {
    // Titul kodlari: 301 — Kimyo 1, «Boshqa Bekzod»niki — Kimyo 2
    await w.db
      .update(teacherStudentCodes)
      .set({ code: 350 })
      .where(eq(teacherStudentCodes.studentId, other.id));
    const list: Rows = [
      ['Kod', 'Ball'],
      [301, 5],
      [350, 7],
    ];
    const v = await upload(w.teacher, list);
    expect(v).toMatchObject({ needs: 'group', groups: [] });
    const both = await view(patch(w.teacher.token, v.id, { groupIds: [w.g1, w.g2] }));
    expect(both.needs).toBeNull();
    expect(both.preview.matched).toHaveLength(2);
  });
});

describe('T-586 ota-ona va oʻquvchi tomoni', () => {
  it('eʼlon qilinmaguncha Exceldan kelgan natija koʻrinmaydi; eʼlondan keyin — koʻrinadi, Rasch — yoʻq', async () => {
    const child = g1[0]!;
    const parent = await w.parentOf(child.id);
    const v = await upload(w.teacher, scannerRows('Koʻrinish', scanned(five())));
    await save(w.teacher.token, v.id);
    const detail = () =>
      w.call('GET', `guardian/tests/${v.id}?studentId=${child.id}`, parent.token);
    expect((await detail()).statusCode).toBe(404);
    const history = await w.call('GET', `tests/student/${child.id}`, parent.token);
    expect(history.body).not.toContain(v.id);
    const mine = await w.call('GET', 'tests/online/mine', child.token);
    expect(mine.body).not.toContain(v.id);

    expect((await w.call('POST', `tests/${v.id}/publish`, w.teacher.token)).statusCode).toBe(201);
    const open = await detail();
    expect(open.statusCode, open.body).toBe(200);
    expect(open.body.toLowerCase()).not.toContain('rasch');
    expect(
      await w.db
        .select()
        .from(tests)
        .where(inArray(tests.id, [v.id])),
    ).toHaveLength(1);
  });
});
