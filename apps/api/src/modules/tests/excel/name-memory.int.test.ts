import type { ExcelImportView, ImportPreviewResponse, RoleCode } from '@lg/contracts';
import { auditLogs, closeDb, excelNameMatches, students, teacherStudentCodes, tests } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Rows, xlsx } from '../../../test/score-files.js';
import { createTestsWorld, dayAt, type TestsWorld } from '../../../test/tests-fixture.js';
import { ExcelImportService } from './excel-import.service.js';

type Person = TestsWorld['teacher'];
let w: TestsWorld;
let director: { id: string; token: string };
let ali: Person;
let sevara: Person;
let twinA: Person;
let twinB: Person;
let visitor: Person;

beforeAll(async () => {
  w = await createTestsWorld();
  ali = await w.student('Aliyev Ali', [w.g1]);
  sevara = await w.student('Rahimova Sevara', [w.g1]);
  twinA = await w.student('Karimova Nilufar', [w.g1]);
  twinB = await w.student('Karimova Nilufar', [w.g1]);
  visitor = await w.student('Boshqa Bekzod', [w.g2]);
  await w.student('Valiyev Vali', [w.g1]);
  await w.student('Samiyev Sami', [w.g1]);
  const codes = [
    [ali, 301],
    [sevara, 214],
    [twinA, 401],
    [twinB, 402],
  ] as const;
  for (const [s, code] of codes)
    await w.db
      .update(teacherStudentCodes)
      .set({ code })
      .where(eq(teacherStudentCodes.studentId, s.id));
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
  await w.db.delete(excelNameMatches);
  await w.db.update(students).set({ archivedAt: null });
});

const as = (who: { id: string }, role: RoleCode) => ({ id: who.id, role, sessionId: '', pv: 0 });
let n = 0;
/** Har safar yangi fayl (ball boshqacha) — takror fayl deb hisoblanmasin. */
const file = (list: [string, number | ''][]): Rows => [
  ['F.I.Sh', 'Titul kod', 'Ball'],
  ['Aliyev Ali', 301, 10 + (++n % 80)],
  ['Valiyev Vali', '', 50],
  ['Samiyev Sami', '', 50],
  ...list.map(([name, code]) => [name, code, 40]),
];
const upload = async (who: { id: string }, rows: Rows, name = `fayl ${++n}.xlsx`) =>
  w.t.app
    .get(ExcelImportService)
    .upload(
      as(who, who.id === director.id ? 'director' : 'teacher'),
      await xlsx({ Reports: rows }),
      name,
    );
const save = async (token: string, v: ExcelImportView, accept: number[] = []) => {
  const res = await w.call('POST', `tests/excel/${v.id}/confirm`, token, { accept });
  expect(res.statusCode, res.body).toBe(201);
  return res.json<ExcelImportView>();
};
const asked = (v: ExcelImportView) => v.preview.suggested.map((s) => s.rawIdentifier);
const acceptAll = (v: ExcelImportView) => v.preview.suggested.map((s) => s.rowNumber);
const recalled = (v: ExcelImportView) => v.preview.matched.filter((m) => m.remembered);
const SEVAR: [string, number] = ['Raximova Sevar', 214];

/** Birinchi fayl: soʻraladi, «Ha» bosilib saqlanadi. */
async function teach(list: [string, number | ''][], who = w.teacher) {
  const v = await upload(who, file(list));
  expect(asked(v)).toEqual(list.map(([name]) => name));
  await save(who.token, v, acceptAll(v));
}

describe('BR-35 (T-588) «Ha, shu bola» eslab qolinadi', () => {
  it('BR-35 birinchi fayl soʻraydi, ikkinchisi soʻramaydi; audit yoziladi', async () => {
    await teach([SEVAR]);
    const next = await upload(w.teacher, file([SEVAR]));
    expect(asked(next)).toEqual([]);
    expect(recalled(next).map((m) => [m.studentId, m.remembered?.why])).toEqual([
      [sevara.id, 'name'],
    ]);
    const audit = await w.db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, 'test.name_match_remember'));
    expect(audit.length).toBeGreaterThan(0);
    // Direktor yuborgan shu guruh fayli ham soʻramaydi (xotira — asosiy ustozniki)
    expect(asked(await upload(director, file([SEVAR])))).toEqual([]);
  });

  it('BR-35 «Yoʻq» (tasdiqlanmagan) qator eslab qolinmaydi', async () => {
    const v = await upload(w.teacher, file([SEVAR]));
    await save(w.teacher.token, v);
    expect(await w.db.select().from(excelNameMatches)).toEqual([]);
    expect(asked(await upload(w.teacher, file([SEVAR])))).toEqual(['Raximova Sevar']);
  });

  it('BR-35 faylda ism yoki kod oʻzgarsa — yana soʻraladi', async () => {
    await teach([SEVAR]);
    expect(asked(await upload(w.teacher, file([['Raximova Seva', 214]])))).toHaveLength(1);
    expect(asked(await upload(w.teacher, file([['Raximova Sevar', 999]])))).toEqual([
      'Raximova Sevar',
    ]);
  });

  it('BR-35 arxivdagi oʻquvchi eslab qolingan boʻlsa ham yozilmaydi', async () => {
    await teach([SEVAR]);
    await w.db.update(students).set({ archivedAt: new Date() }).where(eq(students.id, sevara.id));
    const next = await upload(w.teacher, file([SEVAR]));
    expect(recalled(next)).toEqual([]);
    expect(next.preview.matched.map((m) => m.studentId)).not.toContain(sevara.id);
  });

  it('BR-35 bitta oʻquvchiga ikki qator toʻgʻri kelsa — oʻzi yozilmaydi', async () => {
    await teach([SEVAR]);
    const next = await upload(w.teacher, file([SEVAR, ['Rahimova Sevara', 214]]));
    expect(recalled(next)).toEqual([]);
    expect(next.preview.matched.filter((m) => m.studentId === sevara.id)).toHaveLength(1);
    expect(next.preview.unmatched.map((u) => u.rawIdentifier)).toEqual(['Raximova Sevar']);
  });

  it('BR-35 ikki adash bola: ism va kod birga solishtiriladi', async () => {
    // Kodi birinchisiniki, ismi biroz boshqacha — soʻraladi va faqat shu juftlik eslab qolinadi
    await teach([['Karimova Nilufara', 401]]);
    const next = await upload(w.teacher, file([['Karimova Nilufara', 401]]));
    expect(recalled(next).map((m) => m.studentId)).toEqual([twinA.id]);
    const other = await upload(w.teacher, file([['Karimova Nilufara', 402]]));
    expect(recalled(other)).toEqual([]);
    expect(other.preview.suggested.map((s) => s.suggestedStudentId)).toEqual([twinB.id]);
  });

  it('BR-35 boshqa guruhdagi oʻquvchi: ikkinchi safar soʻralmaydi, testga qoʻshib yoziladi', async () => {
    await teach([['Boshqa Bekzod', '']], director as Person);
    const next = await upload(director, file([['Boshqa Bekzod', '']]));
    expect(recalled(next).map((m) => [m.studentId, m.addToTest])).toEqual([[visitor.id, true]]);
    const saved = await save(director.token, next);
    expect(saved.preview.matched).toEqual([]);
  });

  it('BR-35 xato tuzatiladi: unutilgach yana soʻraladi', async () => {
    await teach([SEVAR]);
    const next = await upload(w.teacher, file([SEVAR]));
    const ids = recalled(next)[0]?.remembered?.ids ?? [];
    const res = await w.call('POST', 'tests/excel/forget', w.teacher.token, { ids });
    expect(res.statusCode, res.body).toBeLessThan(300);
    expect(await w.db.select().from(excelNameMatches)).toEqual([]);
    expect(asked(await upload(w.teacher, file([SEVAR])))).toEqual(['Raximova Sevar']);
    const audit = await w.db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, 'test.name_match_forget'));
    expect(audit).toHaveLength(1);
  });

  it('BR-35 begona ustoz xotirani ishlata olmaydi va oʻchira olmaydi; oʻquvchi — 403', async () => {
    await teach([SEVAR]);
    const theirs = await upload(w.stranger, file([SEVAR]));
    expect(recalled(theirs)).toEqual([]);
    const ids = (await w.db.select().from(excelNameMatches)).map((r) => r.id);
    const res = await w.call('POST', 'tests/excel/forget', w.stranger.token, { ids });
    expect(res.statusCode).toBe(404);
    const child = await w.call('POST', 'tests/excel/forget', ali.token, { ids });
    expect(child.statusCode).toBe(403);
    expect(await w.db.select().from(excelNameMatches)).toHaveLength(ids.length);
  });

  it('BR-35 ilovadagi umumiy ball yoʻli: tasdiqlangan juftlik keyingi testda soʻralmaydi', async () => {
    const make = async () => {
      const body = { groupId: w.g1, title: 'Blok', date: dayAt(0), maxScore: 100 };
      const res = await w.call('POST', 'tests', w.teacher.token, { ...body, sections: [] });
      return res.json<{ id: string }>().id;
    };
    const preview = async (id: string) => {
      const fileBase64 = (await xlsx({ Reports: file([SEVAR]) })).toString('base64');
      const res = await w.call('POST', `tests/${id}/import-preview`, w.teacher.token, {
        fileBase64,
      });
      return res.json<ImportPreviewResponse>();
    };
    const id = await make();
    const row = (await preview(id)).suggested[0];
    expect(row?.file).toEqual({ name: 'Raximova Sevar', code: 214 });
    await w.call('POST', `tests/${id}/import-confirm`, w.teacher.token, {
      results: [{ studentId: row?.suggestedStudentId, score: 40, remember: row?.file }],
    });
    const second = await preview(await make());
    expect(second.suggested).toEqual([]);
    expect(second.matched.find((m) => m.remembered)?.studentId).toBe(sevara.id);
  });

  it('«Almashtirish»: yangi fayl ochiladi, eskisi yopiladi; begona — 404', async () => {
    const v = await upload(w.teacher, file([SEVAR]));
    const fileBase64 = (await xlsx({ Reports: file([]) })).toString('base64');
    const body = { fileBase64, fileName: 'yangi.xlsx' };
    const no = await w.call('POST', `tests/excel/${v.id}/replace`, w.stranger.token, body);
    expect(no.statusCode).toBe(404);
    const res = await w.call('POST', `tests/excel/${v.id}/replace`, w.teacher.token, body);
    expect(res.statusCode, res.body).toBe(201);
    expect(res.json<ExcelImportView>()).toMatchObject({ fileName: 'yangi.xlsx', rowCount: 3 });
    const old = await w.call('GET', `tests/excel/${v.id}`, w.teacher.token);
    expect(old.statusCode).toBe(409);
  });
});
