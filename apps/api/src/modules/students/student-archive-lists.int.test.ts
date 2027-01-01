import type {
  DayAttendance,
  GroupAttendance,
  GroupPaymentsResponse,
  GroupStudentCounts,
  JournalResponse,
  LessonAttendance,
  RoleCode,
  RosterResult,
  StudentResultsResponse,
} from '@lg/contracts';
import { closeDb, createDb, type Database, lessons, seed } from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

/** T-239: bugun guruhdan chiqarilib arxivlangan o'quvchi shu kuni va shu oyda ham ko'rinmaydi. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let groupId = '';
let lessonId = '';
let gone = '';
let stays = '';
const today = formatDateToYmd(new Date());
const start = addDays(today, -10);
const period = today.slice(0, 7);

const call = (method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: {
      // Hisobni qoʻlda faqat Director yozdiradi (T-635)
      authorization: `Bearer ${tokens.get(url.endsWith('/generate') ? 'director' : 'admin') ?? ''}`,
      ...(url === 'billing/payments' ? { 'idempotency-key': crypto.randomUUID() } : {}),
    },
  });
const get = async <T>(url: string): Promise<T> => {
  const res = await call('GET', url);
  expect(res.statusCode, `${url}: ${res.body}`).toBe(200);
  return res.json<T>();
};
const post = async (url: string, body: object) => {
  const res = await call('POST', url, body);
  expect(res.statusCode, `${url}: ${res.body}`).toBeLessThan(300);
  return res.json<{ id: string }>().id;
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const courseId = await post('courses', {
    name: 'Arxiv kursi',
    defaultMonthlyPrice: '500000',
    lessonDurationMin: 90,
  });
  groupId = await post('groups', { courseId, name: 'A-1', maxStudents: 10, startDate: start });
  gone = await post('students', { fullName: 'Arxiv Testov' });
  stays = await post('students', { fullName: 'Faol Testov' });
  const enr = await post('enrollments', { studentId: gone, groupId, startDate: start });
  await post('enrollments', { studentId: stays, groupId, startDate: start });
  const [l] = await db
    .insert(lessons)
    .values({ groupId, date: today, startTime: '10:00', endTime: '11:30' })
    .returning({ id: lessons.id });
  lessonId = l!.id;
  await call('POST', 'billing/invoices/generate', { period });
  await post('billing/payments', { studentId: gone, amount: '100000', method: 'cash' });
  await post(`enrollments/${enr}/end`, { endDate: today, reason: 'left' });
  await post(`students/${gone}/archive`, {});
});
afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('Arxivdagi oʻquvchi guruh roʻyxatlarida yoʻq (T-239, FR-STU-6, BR-32)', () => {
  it('guruh va dars roʻyxati, oʻquvchilar soni', async () => {
    for (const url of [`groups/${groupId}/students`, `lessons/${lessonId}/students`])
      expect((await get<RosterResult>(url)).items.map((s) => s.studentId)).toEqual([stays]);
    expect((await get<GroupStudentCounts>('groups/student-counts')).counts[groupId]).toBe(1);
  });

  it('davomat: dars, oylik jadval, kun nazorati', async () => {
    const lesson = await get<LessonAttendance>(`attendance/lessons/${lessonId}`);
    expect(lesson.expectedStudents.map((s) => s.id)).toEqual([stays]);
    const grid = await get<GroupAttendance>(
      `attendance/groups?groupId=${groupId}&from=${start}&to=${today}`,
    );
    expect(grid.students.map((s) => s.id)).toEqual([stays]);
    const day = await get<DayAttendance>(`attendance/day?date=${today}`);
    expect(day.lessons.find((l) => l.lessonId === lessonId)?.expected).toBe(1);
  });

  it('guruh toʻlovlari: qatori yoʻq, toʻlagan puli tushumda qoladi', async () => {
    const r = await get<GroupPaymentsResponse>(
      `billing/group-payments?groupId=${groupId}&period=${period}`,
    );
    expect(r.rows.map((s) => s.studentId)).toEqual([stays]);
    expect(r.totals).toMatchObject({ billedCount: 1, collected: '100000' });
  });

  it('natijalar: guruh jurnalida yoʻq, oʻz hisoboti (tarixi) ochiq', async () => {
    const q = `from=${start}&to=${today}`;
    const j = await get<JournalResponse>(`results/journal?groupId=${groupId}&${q}`);
    expect(j.students.map((s) => s.id)).toEqual([stays]);
    const own = await get<StudentResultsResponse>(`results/student?studentId=${gone}&${q}`);
    expect(own.groups).toHaveLength(1);
  });
});
