import type {
  DebtAgingResponse,
  RevenueReportResponse,
  RoleCode,
  StatsOverview,
} from '@lg/contracts';
import {
  attendance,
  closeDb,
  createDb,
  type Database,
  enrollments,
  groups,
  ledgerEntries,
  lessons,
  payments,
  seed,
} from '@lg/db';
import { addDays, formatDateToYmd, tashkentInstant } from '@lg/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { mondayOf, shiftMonth } from './dashboard-stats.logic.js';

/** GET /dashboard/stats (R-02b): yigʻmalar hisobot API bilan mos, faqat boshqaruvga. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
const today = formatDateToYmd(new Date());
const month = today.slice(0, 7);

const get = <T>(url: string, role: RoleCode) =>
  t.app
    .inject({
      method: 'GET',
      url: `/api/${url}`,
      headers: { authorization: `Bearer ${tokens.get(role)!}` },
    })
    .then((res) => ({ status: res.statusCode, body: res.json<T>() }));
const post = async (url: string, payload: object) =>
  (
    await t.app.inject({
      method: 'POST',
      url: `/api/${url}`,
      payload,
      headers: { authorization: `Bearer ${tokens.get('admin')!}` },
    })
  ).json<{ id: string }>().id;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const staff = await createUserWithRole(db, 'admin');
  const a = await post('students', { fullName: 'Karimov Anvar' });
  const b = await post('students', { fullName: 'Aliyeva Madina' });
  const courseId = await post('courses', {
    name: 'IELTS',
    defaultMonthlyPrice: '650000',
    lessonDurationMin: 90,
  });
  const [group] = await db
    .insert(groups)
    .values({
      courseId,
      name: 'IELTS 7.0',
      maxStudents: 12,
      startDate: addDays(today, -60),
      monthlyPrice: 650_000n,
      gradingConfig: { scale: '0_5', kinds: ['homework'] },
    })
    .returning();
  // A — oʻtgan oyda kelgan; B — shu oy boshida kelgan (yangi).
  await db.insert(enrollments).values([
    { studentId: a, groupId: group!.id, startDate: `${shiftMonth(month, -1)}-01` },
    { studentId: b, groupId: group!.id, startDate: `${month}-01` },
  ]);

  const pay = (key: string, amount: bigint, paidAt: Date) => ({
    studentId: a,
    amount,
    method: 'cash' as const,
    paidAt,
    receivedBy: staff,
    idempotencyKey: key,
  });
  await db
    .insert(payments)
    .values([
      pay('stats-now', 1_500_000n, new Date()),
      pay('stats-prev', 400_000n, tashkentInstant(`${shiftMonth(month, -1)}-01`, '12:00')),
      pay('stats-old', 700_000n, tashkentInstant(`${shiftMonth(month, -3)}-10`, '12:00')),
      pay('stats-out', 900_000n, tashkentInstant(`${shiftMonth(month, -6)}-10`, '12:00')),
    ]);
  await db.insert(ledgerEntries).values({ studentId: b, entryType: 'invoice', amount: 650_000n });

  const rows = await db
    .insert(lessons)
    .values(
      [today, addDays(mondayOf(today), -7)].map((date) => ({
        groupId: group!.id,
        date,
        startTime: '10:00',
        endTime: '11:30',
      })),
    )
    .returning({ id: lessons.id });
  const mark = (lesson: number, studentId: string, status: 'present' | 'absent' | 'late') => ({
    lessonId: rows[lesson]!.id,
    studentId,
    status,
    lateMinutes: status === 'late' ? 5 : null,
    markedBy: staff,
  });
  await db
    .insert(attendance)
    .values([mark(0, a, 'present'), mark(0, b, 'absent'), mark(1, a, 'late')]);
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('GET /dashboard/stats (R-02b)', () => {
  it('direktor: tushum 6 oy va qarz — hisobot API bilan bir xil sonlar', async () => {
    const { status, body } = await get<StatsOverview>('dashboard/stats', 'director');
    expect(status).toBe(200);
    expect(body.day).toBe(today);
    const months = body.revenue!.months;
    expect(months.map((m) => m.month)).toEqual(
      [-5, -4, -3, -2, -1, 0].map((d) => shiftMonth(month, d)),
    );
    expect(months.map((m) => m.amount)).toEqual(['0', '0', '700000', '0', '400000', '1500000']);
    expect(body.revenue!.prevToDate).toBe('400000');

    const from = `${months[0]!.month}-01`;
    const report = await get<RevenueReportResponse>(
      `reports/revenue?groupBy=month&from=${from}&to=${today}`,
      'director',
    );
    const sum = months.reduce((acc, m) => acc + BigInt(m.amount), 0n);
    expect(sum.toString()).toBe(report.body.totalRevenue);

    const aging = await get<DebtAgingResponse>('reports/debt-aging', 'director');
    expect(body.debt).toEqual({
      total: aging.body.totalDebt,
      debtors: aging.body.totalDebtors,
      over30: aging.body.buckets.critical.totalDebt,
    });
    expect(body.debt).toMatchObject({ total: '650000', debtors: 1 });
  });

  it('davomat 5 hafta (dushanbadan) va oʻquvchilar oqimi', async () => {
    const { body } = await get<StatsOverview>('dashboard/stats', 'director');
    const monday = mondayOf(today);
    expect(body.attendance.map((w) => w.weekStart)).toEqual(
      [-28, -21, -14, -7, 0].map((d) => addDays(monday, d)),
    );
    expect(body.attendance.slice(2)).toEqual([
      { weekStart: addDays(monday, -14), attended: 0, total: 0, percent: null },
      { weekStart: addDays(monday, -7), attended: 1, total: 1, percent: 100 },
      { weekStart: monday, attended: 1, total: 2, percent: 50 },
    ]);
    expect(body.students).toEqual({ active: 2, joined: 1, left: 0, leftPrev: 0 });
  });

  it('admin: `finance.view` yoʻq — tushum `null`, qolgani bor', async () => {
    const { status, body } = await get<StatsOverview>('dashboard/stats', 'admin');
    expect(status).toBe(200);
    expect(body.revenue).toBeNull();
    expect(body.debt?.total).toBe('650000');
    expect(body.students.active).toBe(2);
  });

  it('forbidden: ustoz, ota-ona va oʻquvchi — 403', async () => {
    for (const role of ['teacher', 'guardian', 'student'] as const)
      expect((await get('dashboard/stats', role)).status).toBe(403);
  });
});
