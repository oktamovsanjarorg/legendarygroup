import type {
  BotExcelResult,
  ImportPreviewResponse,
  RoleCode,
  TestImportTarget,
  TestItem,
} from '@lg/contracts';
import { auditLogs, closeDb, createDb, type Database, files, seed, users } from '@lg/db';
import { and, eq } from 'drizzle-orm';
import ExcelJS from 'exceljs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INTERNAL_TOKEN_HEADER } from '../../../common/guards/internal-token.guard.js';
import { TEST_ENV } from '../../../test/env.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../../test/test-app.js';

/** B-04 (T-302): ustoz Excel'ni botga yuboradi → import yozuvi → MT-08 oldindan ko'rish. */
let t: TestApp;
let db: Database;
let tg: Server;
let tgDown = false;
let xlsx: Buffer;
let tokens: Map<RoleCode, string>;
let teacher: string;
let groupId: string;
let studentId: string;
let test1: string;
let importId: string;

const TEACHER_TG = 7101;
const call = (method: 'GET' | 'POST', url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const bot = (payload: object, token: string = TEST_ENV.INTERNAL_API_TOKEN) =>
  t.app.inject({
    method: 'POST',
    url: '/internal/tests/excel',
    payload,
    headers: { [INTERNAL_TOKEN_HEADER]: token },
  });
const excel = async (testId?: string) =>
  (await bot({ telegramId: TEACHER_TG, telegramFileId: 'FILE-1', testId })).json<BotExcelResult>();

/** Soxta Telegram Bot API: `getFile` va fayl. */
async function startTelegram(): Promise<string> {
  tg = createServer((req, res) => {
    if (tgDown) return void res.writeHead(500).end();
    if (req.url?.includes('/getFile')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      return void res.end(JSON.stringify({ ok: true, result: { file_path: 'documents/a.xlsx' } }));
    }
    if (req.url?.endsWith('/documents/a.xlsx')) return void res.writeHead(200).end(xlsx);
    res.writeHead(404).end();
  });
  await new Promise<void>((r) => tg.listen(0, '127.0.0.1', r));
  return `http://127.0.0.1:${(tg.address() as AddressInfo).port}`;
}

beforeAll(async () => {
  t = await createRealTestApp([], { TELEGRAM_API_URL: await startTelegram() });
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const admin = tokens.get('admin')!;
  const teacherId = await createUserWithRole(db, 'teacher');
  await db
    .update(users)
    .set({ telegramId: BigInt(TEACHER_TG) })
    .where(eq(users.id, teacherId));
  teacher = await tokenFor(t, db, teacherId, 'teacher');
  const courseId = (
    await call('POST', 'courses', admin, {
      name: 'Ingliz',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    })
  ).json<{ id: string }>().id;
  const roomId = (await call('POST', 'rooms', admin, { name: 'B-1', capacity: 20 })).json<{
    id: string;
  }>().id;
  groupId = (
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'IELTS-B04',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    })
  ).json<{ id: string }>().id;
  const st = (
    await call('POST', 'students', admin, {
      fullName: 'Karimov Jasur',
      guardians: [{ fullName: 'Ota', phone: '+998901110001', relation: 'father' }],
    })
  ).json<{ id: string; code: number }>();
  studentId = st.id;
  await call('POST', 'enrollments', admin, { studentId, groupId, startDate: '2026-11-01' });

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Natijalar');
  ws.addRow(['Oʻquvchi kodi', 'F.I.Sh', 'Umumiy ball']);
  ws.addRow([st.code, 'Karimov Jasur', 33]);
  xlsx = Buffer.from(await wb.xlsx.writeBuffer());
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
  await new Promise<void>((r) => tg.close(() => r()));
});

const newTest = async (title: string) =>
  (
    await call('POST', 'tests', teacher, { groupId, title, date: '2026-11-20', maxScore: 40 })
  ).json<TestItem>().id;

describe('B-04: Excel botga (T-302, FR-GRD-4)', () => {
  it('ichki token yoʻq — rad', async () => {
    expect((await bot({ telegramId: TEACHER_TG, telegramFileId: 'x' }, 'wrong')).statusCode).toBe(
      401,
    );
  });

  it('notanish yoki ustoz boʻlmagan Telegram — not_teacher', async () => {
    const res = await bot({ telegramId: 999999, telegramFileId: 'x' });
    expect(res.json<BotExcelResult>()).toEqual({ status: 'not_teacher' });
  });

  it('eʼlon qilinmagan test yoʻq — no_tests', async () => {
    expect(await excel()).toEqual({ status: 'no_tests' });
  });

  it('bitta test — darhol saqlanadi (test_import fayli, audit)', async () => {
    test1 = await newTest('Unit 1');
    const res = await excel();
    expect(res).toMatchObject({ status: 'ready', testTitle: 'Unit 1' });
    importId = (res as { importId: string }).importId;
    const stored = await db.select().from(files).where(eq(files.purpose, 'test_import'));
    expect(stored).toHaveLength(1);
    const audit = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'test.import_upload'), eq(auditLogs.entityId, test1)));
    expect(audit).toHaveLength(1);
  });

  it('bir nechta test — tanlash, soʻng tanlangan testga', async () => {
    const test2 = await newTest('Unit 2');
    const choose = await excel();
    expect(choose.status).toBe('choose');
    expect(
      (choose as { tests: { id: string; groupName: string }[] }).tests.map((x) => x.id).sort(),
    ).toEqual([test1, test2].sort());
    expect(await excel(test2)).toMatchObject({ status: 'ready', testTitle: 'Unit 2' });
  });

  it('Telegram ishlamasa — 502 TELEGRAM_FILE_UNAVAILABLE', async () => {
    tgDown = true;
    const res = await bot({ telegramId: TEACHER_TG, telegramFileId: 'FILE-1', testId: test1 });
    tgDown = false;
    expect(res.statusCode).toBe(502);
    expect(res.json<{ code: string }>().code).toBe('TELEGRAM_FILE_UNAVAILABLE');
  });
});

describe('B-04: MT-08 deep link (imp_<importId>)', () => {
  it('yuborgan ustoz — test va guruh; boshqalar — 404/403', async () => {
    const res = await call('GET', `tests/imports/${importId}`, teacher);
    expect(res.json<TestImportTarget>()).toEqual({ importId, testId: test1, groupId });
    expect((await call('GET', `tests/imports/${importId}`, tokens.get('admin')!)).statusCode).toBe(
      404,
    );
    expect(
      (await call('GET', `tests/imports/${importId}`, tokens.get('teacher')!)).statusCode,
    ).toBe(404);
    expect(
      (await call('GET', `tests/imports/${importId}`, tokens.get('guardian')!)).statusCode,
    ).toBe(403);
  });

  it('saqlangan fayldan oldindan koʻrish — kod boʻyicha moslik', async () => {
    const res = await call('POST', `tests/${test1}/import-preview-file`, teacher, { importId });
    expect(res.statusCode).toBe(200);
    const preview = res.json<ImportPreviewResponse>();
    expect(preview.matched.map((m) => [m.studentId, m.score])).toEqual([[studentId, 33]]);
  });

  it('boshqa test id bilan — 404', async () => {
    const other = await newTest('Unit 3');
    const res = await call('POST', `tests/${other}/import-preview-file`, teacher, { importId });
    expect(res.statusCode).toBe(404);
  });
});

describe('FR-GRD-4: moslashtirish eslab qolinadi', () => {
  const COLS = { code: null, name: 3, score: 1, sections: {} };
  let shuffled: string;

  beforeAll(async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Skaner');
    ws.addRow(['Natija', 'Sinf', 'Talaba']);
    ws.addRow([27, '7-A', 'Karimov Jasur']);
    shuffled = Buffer.from(await wb.xlsx.writeBuffer()).toString('base64');
  });

  const preview = (testId: string, columns?: object) =>
    call('POST', `tests/${testId}/import-preview`, teacher, { fileBase64: shuffled, columns });

  it('tanlangan ustunlar bilan — mos keladi; tasdiqlanganda saqlanadi', async () => {
    const res = (await preview(test1, COLS)).json<ImportPreviewResponse>();
    expect(res.headers).toEqual(['Natija', 'Sinf', 'Talaba']);
    expect(res.matched.map((m) => [m.studentId, m.score])).toEqual([[studentId, 27]]);
    const ok = await call('POST', `tests/${test1}/import-confirm`, teacher, {
      results: [{ studentId, score: 27 }],
      columns: COLS,
    });
    expect(ok.statusCode).toBe(201);
  });

  it('keyingi importda ustunlar tanlanmasa — eslab qolingani', async () => {
    const other = await newTest('Unit 4');
    const res = (await preview(other)).json<ImportPreviewResponse>();
    expect(res.columns).toEqual(COLS);
    expect(res.matched).toHaveLength(1);
  });
});
