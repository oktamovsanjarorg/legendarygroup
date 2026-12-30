import type {
  PaperAnswersView,
  PaperBatchResult,
  PaperImportPreview,
  PaperRosterItem,
  RoleCode,
} from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  notifications,
  seed,
  students,
  testResults,
  users,
} from '@lg/db';
import { and, eq } from 'drizzle-orm';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { attachPaper } from '../../test/test-paper.js';

let t: TestApp;
let db: Database;
let admin: string;
let teacher: string;
let teacherId: string;
let otherTeacher: string;
let groupId: string;
const pupils: { id: string; token: string }[] = [];

type Method = 'GET' | 'POST' | 'PUT';
const call = (method: Method, url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;

async function pupil(i: number): Promise<{ id: string; token: string }> {
  const studentId = idOf(
    await call('POST', 'students', admin, {
      fullName: `Qogʻoz Oʻquvchi ${i}`,
      phone: `+9989312304${String(i).padStart(2, '0')}`,
    }),
  );
  await call('POST', 'enrollments', admin, { studentId, groupId, startDate: '2026-11-01' });
  const userId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId }).where(eq(students.id, studentId));
  return { id: studentId, token: await tokenFor(t, db, userId, 'student') };
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  const tokens: Map<RoleCode, string> = await tokensForAllRoles(t, db);
  admin = tokens.get('admin') ?? '';
  teacherId = await createUserWithRole(db, 'teacher');
  teacher = await tokenFor(t, db, teacherId, 'teacher');
  otherTeacher = await tokenFor(t, db, await createUserWithRole(db, 'teacher'), 'teacher');
  const courseId = idOf(
    await call('POST', 'courses', admin, {
      name: 'Kimyo',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    }),
  );
  const roomId = idOf(await call('POST', 'rooms', admin, { name: 'Xona 8', capacity: 20 }));
  groupId = idOf(
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'CHEM-PAPER-01',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
  for (let i = 1; i <= 2; i++) pupils.push(await pupil(i));
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

async function paperTest(key = 'abcda'): Promise<string> {
  const id = idOf(
    await call('POST', 'tests/online', teacher, {
      groupId,
      title: 'Qogʻoz',
      date: '2026-12-13',
      questionCount: 5,
    }),
  );
  if (key) await call('PUT', `tests/${id}/key`, teacher, { text: key });
  return id;
}

const enter = (id: string, studentId: string, answers: string, token = teacher) =>
  call('PUT', `tests/${id}/paper`, token, { studentId, answers });

async function storedScore(testId: string, studentId: string) {
  const [row] = await db
    .select({ score: testResults.score, version: testResults.version })
    .from(testResults)
    .where(and(eq(testResults.testId, testId), eq(testResults.studentId, studentId)));
  return row;
}

describe('T-279 qogʻoz test: javoblar qatori (FR-TST-7)', () => {
  it('qator baholanadi va natijaga yoziladi; qayta kiritilsa almashtiriladi', async () => {
    const id = await paperTest();
    const [p] = pupils;
    const first = await enter(id, p!.id, 'ab-d');
    expect(first.statusCode).toBe(200);
    const view = first.json<PaperAnswersView>();
    expect(view.answers).toEqual({ '1': 'a', '2': 'b', '4': 'd' });
    expect(view.score).toMatchObject({ correct: 3, wrong: 0, blank: 2, percent: 60 });
    expect(await storedScore(id, p!.id)).toMatchObject({ score: 3 });
    const roster = (await call('GET', `tests/${id}/paper`, teacher)).json<PaperRosterItem[]>();
    expect(roster).toHaveLength(pupils.length);
    expect(roster.find((r) => r.studentId === p!.id)).toMatchObject({
      answers: 'ab-d-',
      status: 'submitted',
      score: { correct: 3 },
    });
    expect(roster.find((r) => r.studentId !== p!.id)).toMatchObject({ answers: null, score: null });

    const again = await enter(id, p!.id, '1-a 2-b 3-c 4-d 5-a');
    expect(again.json<PaperAnswersView>().score).toMatchObject({ correct: 5, percent: 100 });
    expect(await storedScore(id, p!.id)).toMatchObject({ score: 5, version: 2 });
  });

  it('xato qator, toʻliq boʻlmagan kalit, guruhdan tashqari oʻquvchi va begona ustoz', async () => {
    const id = await paperTest();
    const [p] = pupils;
    const bad = await enter(id, p!.id, 'abx');
    expect(bad.statusCode).toBe(400);
    expect(bad.json<{ details: string[] }>().details).toEqual(['3-savolda «x» — variant emas.']);
    expect((await enter(id, p!.id, 'abcd', otherTeacher)).statusCode).toBe(404);
    const stranger = idOf(
      await call('POST', 'students', admin, { fullName: 'Begona', phone: '+998931230499' }),
    );
    expect((await enter(id, stranger, 'abcd')).statusCode).toBe(404);
    const noKey = await enter(await paperTest(''), p!.id, 'abcd');
    expect(noKey.statusCode).toBe(409);
    expect(noKey.json<{ code: string }>().code).toBe('KEY_INCOMPLETE');
  });

  it('oʻquvchi onlayn yechayotgan boʻlsa — 409, javoblari ustidan yozilmaydi', async () => {
    const id = await paperTest();
    const [, p] = pupils;
    await attachPaper(db, id);
    expect((await call('POST', `tests/${id}/open`, teacher)).statusCode).toBe(201);
    await call('POST', `tests/${id}/attempt`, p!.token);
    const res = await enter(id, p!.id, 'abcda');
    expect(res.statusCode).toBe(409);
    expect(res.json<{ code: string }>().code).toBe('ATTEMPT_IN_PROGRESS');
  });
});

describe('T-279 qogʻoz test Excel: shablon → oldindan koʻrish → saqlash', () => {
  it('«Javoblar» ustuni oʻqiladi, xato qator alohida, saqlashda har qator baholanadi', async () => {
    const id = await paperTest();
    const tpl = await call('GET', `tests/${id}/paper/template.xlsx`, teacher);
    expect(tpl.statusCode).toBe(200);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(tpl.rawPayload as never);
    const sheet = book.worksheets[0]!;
    expect(sheet.getRow(1).getCell(3).text).toContain('Javoblar (5 ta');
    expect(sheet.rowCount).toBe(1 + pupils.length);
    sheet.getRow(2).getCell(3).value = 'abcda';
    sheet.getRow(3).getCell(3).value = 'abz';
    const fileBase64 = Buffer.from(await book.xlsx.writeBuffer()).toString('base64');

    const preview = await call('POST', `tests/${id}/paper/preview`, teacher, { fileBase64 });
    expect(preview.statusCode).toBe(201);
    const view = preview.json<PaperImportPreview>();
    expect(view.rows).toHaveLength(1);
    expect(view.rows[0]).toMatchObject({ matchType: 'code', answers: 'abcda' });
    expect(view.unmatched).toEqual([
      expect.objectContaining({ rowNumber: 3, reason: '3-savolda «z» — variant emas.' }),
    ]);

    const stranger = idOf(
      await call('POST', 'students', admin, { fullName: 'Begona 2', phone: '+998931230498' }),
    );
    const rows = [...view.rows.map((r) => ({ studentId: r.studentId, answers: r.answers }))];
    rows.push({ studentId: stranger, answers: 'abcd' });
    const saved = await call('PUT', `tests/${id}/paper/batch`, teacher, { rows });
    expect(saved.statusCode).toBe(200);
    const result = saved.json<PaperBatchResult>();
    expect(result.entered[0]?.score).toMatchObject({ correct: 5 });
    expect(result.failed).toEqual([{ studentId: stranger, code: 'STUDENT_NOT_IN_GROUP' }]);
    expect((await call('PUT', `tests/${id}/paper/batch`, otherTeacher, { rows })).statusCode).toBe(
      404,
    );
  });

  it('T-586: ustozning oʻz fayli — har savol alohida ustunda, sarlavhasi va tartibi boshqacha', async () => {
    const id = await paperTest();
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('9-A');
    sheet.addRow(['5-mavzu']);
    sheet.addRow(['№', 'F.I.Sh', 1, 2, 3, 4, 5]);
    sheet.addRow([1, 'Oʻquvchi 1 Qogʻoz', 'A', 'B', 'C', 'D', '']);
    sheet.addRow([2, 'Qogʻoz Oʻquvchi 2', 'a', 'b', 'zz', 'd', 'a']);
    const fileBase64 = Buffer.from(await book.xlsx.writeBuffer()).toString('base64');
    const res = await call('POST', `tests/${id}/paper/preview`, teacher, { fileBase64 });
    expect(res.statusCode, res.body).toBe(201);
    const view = res.json<PaperImportPreview>();
    expect(view.rows.map((r) => [r.studentId, r.answers])).toEqual([[pupils[0]?.id, 'abcd-']]);
    expect(view.unmatched.map((u) => u.reason)).toEqual(['INVALID_ANSWER']);
    const broken = Buffer.from('bu excel emas').toString('base64');
    const bad = await call('POST', `tests/${id}/paper/preview`, teacher, { fileBase64: broken });
    expect(bad.json<{ code: string }>().code).toBe('TEST_FILE_UNREADABLE');
  });

  it('shablon bot chatiga yuboriladi; botga ulanmagan — NO_TELEGRAM, begona ustoz — 404', async () => {
    const id = await paperTest();
    const send = (token: string) => call('POST', `tests/${id}/paper/template/send`, token);
    const bare = await send(teacher);
    expect(bare.statusCode).toBe(409);
    expect(bare.json<{ code: string }>().code).toBe('NO_TELEGRAM');
    expect((await send(otherTeacher)).statusCode).toBe(404);

    await db.update(users).set({ telegramId: 990279n }).where(eq(users.id, teacherId));
    expect((await send(teacher)).statusCode).toBe(201);
    const sent = await db.select().from(notifications).where(eq(notifications.userId, teacherId));
    expect(sent.map((n) => n.type)).toEqual(['report_file']);
    expect(sent[0]?.payload).toMatchObject({ fileName: `javoblar-${id.slice(0, 8)}.xlsx` });
  });
});
