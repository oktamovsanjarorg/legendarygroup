import type { DirectorDashboardKpi, RoleCode } from '@lg/contracts';
import {
  approvalRequests,
  attendance,
  closeDb,
  createDb,
  type Database,
  enrollments,
  groups,
  lessons,
  payments,
  seed,
} from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { DashboardCron } from './dashboard.cron.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;

let directorToken: string;
let adminToken: string;
let adminUser: string;
let parentToken: string;
let payer: string;

const call = (url: string, token: string) =>
  t.app.inject({
    method: 'GET',
    url: `/api/${url}`,
    headers: { authorization: `Bearer ${token}` },
  });

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);

  directorToken = tokens.get('director')!;
  adminToken = tokens.get('admin')!;

  const parentUserId = await createUserWithRole(db, 'guardian', '+998905554433');
  parentToken = await tokenFor(t, db, parentUserId, 'guardian');

  const adminUserId = await createUserWithRole(db, 'admin', '+998905554422');
  adminUser = adminUserId;

  // Test uchun o'quvchi, guruh va to'lov yaratamiz
  const studentRes = await t.app.inject({
    method: 'POST',
    url: '/api/students',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: { fullName: 'Ergashev Bobur', birthDate: '2012-08-20', gender: 'male' },
  });
  const studentId = studentRes.json<{ id: string }>().id;
  payer = studentId;

  const now = new Date();
  // Server «bugun»i — Asia/Tashkent (UTC 19:00–24:00 da UTC sanasi bir kun orqada).
  const todayYmd = formatDateToYmd(now);

  // Bugungi to'lov
  await db.insert(payments).values({
    studentId,
    amount: 1_500_000n,
    method: 'cash',
    paidAt: now,
    receivedBy: adminUserId,
    idempotencyKey: 'dash-test-pay-1',
  });

  // Bugungi dars
  const roomRes = await t.app.inject({
    method: 'POST',
    url: '/api/rooms',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: { name: 'Xona 202', capacity: 20 },
  });
  const roomId = roomRes.json<{ id: string }>().id;

  const courseRes = await t.app.inject({
    method: 'POST',
    url: '/api/courses',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: { name: 'Robototexnika', defaultMonthlyPrice: '600000', lessonDurationMin: 90 },
  });
  const courseId = courseRes.json<{ id: string }>().id;

  const groupRes = await t.app.inject({
    method: 'POST',
    url: '/api/groups',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: {
      courseId,
      roomId,
      name: 'ROBO-01',
      maxStudents: 10,
      startDate: todayYmd,
      monthlyPrice: '600000',
    },
  });
  const groupId = groupRes.json<{ id: string }>().id;
  await t.app.inject({
    method: 'POST',
    url: '/api/enrollments',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: { studentId, groupId, startDate: todayYmd },
  });
  // T-241: o'quvchisiz guruh — darsi davomat kutmaydi; undan ko'chgan — «ketgan» ham, «yangi» ham emas
  const [empty] = await db
    .insert(groups)
    .values({
      courseId,
      name: 'BOʻSH-01',
      maxStudents: 10,
      startDate: todayYmd,
      monthlyPrice: 1n,
      gradingConfig: { scale: '0_5', kinds: ['homework'] },
    })
    .returning();
  await db.insert(lessons).values({
    groupId: empty!.id,
    date: todayYmd,
    startTime: '00:03',
    endTime: '00:04',
    status: 'scheduled',
  });
  await db.insert(enrollments).values({
    studentId,
    groupId: empty!.id,
    startDate: addDays(todayYmd, -1),
    endDate: addDays(todayYmd, -1),
    endReason: 'transferred',
  });

  await db.insert(lessons).values({
    groupId,
    date: todayYmd,
    startTime: '10:00',
    endTime: '11:30',
    roomId,
    status: 'scheduled',
  });
  // "Belgilanmagan" — faqat tugagan, bekor qilinmagan va davomatsiz darslar (FR-ATT-5).
  const mk = (startTime: string, endTime: string, cancelled = false) =>
    db
      .insert(lessons)
      .values({
        groupId,
        date: todayYmd,
        startTime,
        endTime,
        roomId,
        ...(cancelled
          ? {
              status: 'cancelled' as const,
              cancelSource: 'manual' as const,
              cancelledAt: new Date(),
            }
          : { status: 'scheduled' as const }),
      })
      .returning();
  await mk('00:00', '00:01');
  await mk('00:01', '00:02', true);
  await mk('23:58', '23:59');
  const [marked] = await mk('00:02', '00:03');
  const markerId = await createUserWithRole(db, 'teacher');
  await db
    .insert(attendance)
    .values({ lessonId: marked!.id, studentId, status: 'absent', markedBy: markerId });
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-405: Director Dashboard (FR-DASH-1, 5)', () => {
  it('RBAC: Ota-ona dashboardni koʻrolmaydi (403), Director va Admin koʻradi (200)', async () => {
    const parentRes = await call('dashboard/director', parentToken);
    expect(parentRes.statusCode).toBe(403);

    const adminRes = await call('dashboard/director', adminToken);
    expect(adminRes.statusCode).toBe(200);

    const dirRes = await call('dashboard/director', directorToken);
    expect(dirRes.statusCode).toBe(200);
  });

  it('FR-DASH-1: Dashboard KPI maʼlumotlari toʻliq va toʻgʻri qaytadi', async () => {
    const res = await call('dashboard/director?refresh=true', directorToken);
    expect(res.statusCode).toBe(200);
    const kpi = res.json<DirectorDashboardKpi>();

    expect(BigInt(kpi.revenueMonth)).toBeGreaterThanOrEqual(1_500_000n);
    expect(BigInt(kpi.revenueToday)).toBeGreaterThanOrEqual(1_500_000n);
    expect(kpi.daily.length).toBeGreaterThanOrEqual(1);
    expect(kpi.todayLessons.length).toBeGreaterThanOrEqual(1);
    expect(kpi.todayLessons[0]?.group).toBe('ROBO-01');
    // 00:00–00:01 tugagan (davomatsiz) + 10:00–11:30 (tugagan bo'lsa); bekor qilingan, 23:58
    // dagi va davomati bor darslar sanalmaydi.
    const nowHm = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Tashkent',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(new Date());
    expect(kpi.unmarked).toBe(1 + (nowHm >= '11:30' ? 1 : 0));
    expect(kpi.absentToday).toBe(1);
    expect(kpi.activeStudents).toBe(1);
    expect(kpi.left).toBe(0);
    // T-220: har dars holati — «Bugun» ishlar ro'yxati shundan quriladi.
    const byStart = new Map(kpi.todayLessons.map((l) => [l.start.slice(0, 5), l.status]));
    expect(byStart.get('00:00')).toBe('unmarked');
    expect(byStart.get('00:01')).toBe('cancelled');
    expect(byStart.get('00:02')).toBe('marked');
    expect(byStart.get('00:03')).not.toBe('unmarked'); // o'quvchisiz guruh
    expect(byStart.get('23:58')).toBe('upcoming');
    expect(kpi.todayLessons.filter((l) => l.status === 'unmarked')).toHaveLength(kpi.unmarked);
    expect(kpi.cachedAt).toBeDefined();
  });

  it('Redis orqali keshlanadi (<= 5 daqiqa TTL) va refresh majburiy yangilaydi', async () => {
    const firstRes = await call('dashboard/director', directorToken);
    const firstCachedAt = firstRes.json<DirectorDashboardKpi>().cachedAt;

    // Ikkinchi so'rov tezda keshdan kelishi kerak
    const secondRes = await call('dashboard/director', directorToken);
    const secondCachedAt = secondRes.json<DirectorDashboardKpi>().cachedAt;
    expect(secondCachedAt).toBe(firstCachedAt);

    // Majburiy yangilash (refresh=true)
    const refreshRes = await call('dashboard/director?refresh=true', directorToken);
    expect(refreshRes.statusCode).toBe(200);
  });

  it('T-165: navbat va soʻrovlar soni keshdan emas — yangi soʻrov darhol koʻrinadi', async () => {
    const before = (await call('dashboard/director', directorToken)).json<DirectorDashboardKpi>();
    await db.insert(approvalRequests).values({
      type: 'refund',
      payload: {},
      reason: 'Kesh testi',
      requestedBy: adminUser,
      expiresAt: new Date(Date.now() + 86_400_000),
    });
    const after = (await call('dashboard/director', directorToken)).json<DirectorDashboardKpi>();
    expect(after.cachedAt).toBe(before.cachedAt);
    expect(after.approvals).toBe(before.approvals + 1);
  });

  it('T-527: yangi toʻlov tushum va oy yigʻindisida darhol koʻrinadi (kesh 5 daqiqa kutdirmaydi)', async () => {
    const read = async () =>
      (await call('dashboard/director', directorToken)).json<DirectorDashboardKpi>();
    const before = await read();
    await db.insert(payments).values({
      studentId: payer,
      amount: 250_000n,
      method: 'cash',
      paidAt: new Date(),
      receivedBy: adminUser,
      idempotencyKey: 'dash-test-pay-2',
    });
    const after = await read();
    const sum = (k: DirectorDashboardKpi) => k.daily.reduce((s, d) => s + BigInt(d.amount), 0n);
    expect(after.cachedAt).toBe(before.cachedAt);
    expect(BigInt(after.revenueToday)).toBe(BigInt(before.revenueToday) + 250_000n);
    expect(BigInt(after.revenueMonth)).toBe(BigInt(before.revenueMonth) + 250_000n);
    expect(sum(after)).toBe(BigInt(after.revenueMonth));
  });

  it('21:00 kunlik xulosa cron vazifasi roʻyxatdan oʻtgan va xatoliksiz bajariladi', async () => {
    const cron = t.app.get(DashboardCron);
    expect(cron).toBeDefined();
    await expect(cron.sendDailySummary()).resolves.toBeUndefined();
  });
});
