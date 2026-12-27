import type { RoleCode, TestAnalysisView } from '@lg/contracts';
import { closeDb, createDb, type Database, seed, students } from '@lg/db';
import { eq } from 'drizzle-orm';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { attachPaper } from '../../test/test-paper.js';

let t: TestApp;
let db: Database;
let admin: string;
let teacher: string;
let otherTeacher: string;
let groupId: string;
const pupils: string[] = [];

type Method = 'GET' | 'POST' | 'PUT';
const call = (method: Method, url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;

async function pupil(i: number): Promise<string> {
  const studentId = idOf(
    await call('POST', 'students', admin, {
      fullName: `Tahlil Oʻquvchi ${i}`,
      phone: `+9989312303${String(i).padStart(2, '0')}`,
    }),
  );
  await call('POST', 'enrollments', admin, { studentId, groupId, startDate: '2026-11-01' });
  const userId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId }).where(eq(students.id, studentId));
  return tokenFor(t, db, userId, 'student');
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  const tokens: Map<RoleCode, string> = await tokensForAllRoles(t, db);
  admin = tokens.get('admin') ?? '';
  const teacherId = await createUserWithRole(db, 'teacher');
  teacher = await tokenFor(t, db, teacherId, 'teacher');
  otherTeacher = await tokenFor(t, db, await createUserWithRole(db, 'teacher'), 'teacher');
  const courseId = idOf(
    await call('POST', 'courses', admin, {
      name: 'Kimyo',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    }),
  );
  const roomId = idOf(await call('POST', 'rooms', admin, { name: 'Xona 7', capacity: 20 }));
  groupId = idOf(
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'CHEM-ANALYSIS-01',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
  for (let i = 1; i <= 4; i++) pupils.push(await pupil(i));
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

/** Kalit `abcda`; 4 o'quvchi javoblari (5-savol hamma uchun xato/bo'sh — eng qiyini). */
const SHEETS: Record<string, string | null>[] = [
  { '1': 'a', '2': 'b', '3': 'c', '4': 'd', '5': 'b' },
  { '1': 'a', '2': 'b', '3': 'c', '4': 'a', '5': 'b' },
  { '1': 'a', '2': 'b', '3': 'a', '4': 'a', '5': 'c' },
  { '1': 'a', '2': 'c', '3': 'a', '4': 'a', '5': null },
];

async function testWithAttempts(): Promise<string> {
  const id = idOf(
    await call('POST', 'tests/online', teacher, {
      groupId,
      title: 'Tahlil',
      date: '2026-12-13',
      questionCount: 5,
      settings: { timeLimitMin: 30 },
    }),
  );
  await call('PUT', `tests/${id}/key`, teacher, { text: 'abcda' });
  await attachPaper(db, id);
  expect((await call('POST', `tests/${id}/open`, teacher)).statusCode).toBe(201);
  for (const [i, token] of pupils.entries()) {
    await call('POST', `tests/${id}/attempt`, token);
    await call('PUT', `tests/${id}/attempt/answers`, token, { clientSeq: 1, answers: SHEETS[i] });
    // Oxirgisi topshirmaydi: ochiq urinish tahlilga kirmaydi
    if (i < 3) await call('POST', `tests/${id}/attempt/submit`, token, {});
  }
  return id;
}

describe('T-278 savol tahlili (FR-TST-6)', () => {
  it('qiyinlik, variantlar va eng qiyin savollar; faqat topshirilgan urinishlar', async () => {
    const id = await testWithAttempts();
    const res = await call('GET', `tests/${id}/analysis`, teacher);
    expect(res.statusCode).toBe(200);
    const view = res.json<TestAnalysisView>();
    expect(view.attempts).toBe(3);
    const q = (n: number) => view.questions.find((x) => x.q === n);
    expect(q(1)?.correctPct).toBe(100);
    expect(q(3)?.correctPct).toBe(67);
    expect(q(5)?.correctPct).toBe(0);
    expect(q(5)?.options).toEqual({ b: 2, c: 1 });
    // 5 savolda hammasi «eng qiyin 5»da; tartib — to'g'ri ulushi bo'yicha
    expect(view.hardest.slice(0, 3)).toEqual([5, 4, 3]);
  });

  it('bekor qilingan savol eng qiyinlar qatorida emas; Excel yuklanadi', async () => {
    const id = await testWithAttempts();
    expect((await call('POST', `tests/${id}/questions/5/void`, teacher)).statusCode).toBe(201);
    const view = (await call('GET', `tests/${id}/analysis`, teacher)).json<TestAnalysisView>();
    expect(view.questions.find((x) => x.q === 5)?.void).toBe(true);
    expect(view.hardest).not.toContain(5);
    const file = await call('GET', `tests/${id}/analysis.xlsx`, teacher);
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-disposition']).toContain('test-analysis-');
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(file.rawPayload as unknown as ArrayBuffer);
    const sheet = book.getWorksheet('Savollar');
    expect(sheet?.rowCount).toBe(6);
    expect(sheet?.getRow(6).getCell(sheet.columnCount).value).toBe('Bekor qilingan');
  });

  it("boshqa guruh ustozi (404, mavjudligi yashiriladi) va o'quvchi (403) ko'ra olmaydi", async () => {
    const id = await testWithAttempts();
    expect((await call('GET', `tests/${id}/analysis`, otherTeacher)).statusCode).toBe(404);
    expect((await call('GET', `tests/${id}/analysis`, pupils[0] ?? '')).statusCode).toBe(403);
  });
});
