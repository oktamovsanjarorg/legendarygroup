import {
  DEFAULT_BRANCH_ID,
  type DebtAgingResponse,
  type RevenueReportResponse,
  type RoleCode,
} from '@lg/contracts';
import {
  closeDb,
  courses,
  createDb,
  type Database,
  enrollments,
  grades,
  groups,
  guardians,
  invoices,
  leads,
  ledgerEntries,
  lessons,
  notifications,
  payments,
  seed,
  studentGuardians,
  students,
  teacherComments,
  users,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { ParentDigestService } from './parent-digest.service.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let directorToken: string;
let parentToken: string;
let studentId: string;

const call = (method: 'GET' | 'POST', url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);

  directorToken = tokens.get('director')!;
  const parentUserId = await createUserWithRole(db, 'guardian', '+998907771122');
  parentToken = await tokenFor(t, db, parentUserId, 'guardian');

  // Test o'quvchi, kurs, guruh va to'lov yaratamiz
  const [course] = await db
    .insert(courses)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      name: 'Hisobot Test Kursi',
      defaultMonthlyPrice: 800000n,
      lessonDurationMin: 80,
    })
    .returning();
  if (!course) throw new Error('course not created');

  const [group] = await db
    .insert(groups)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      courseId: course.id,
      name: 'Hisobot Guruhi 101',
      monthlyPrice: 800000n,
      maxStudents: 15,
      startDate: '2026-09-01',
      gradingConfig: { scale: '0_5', kinds: ['homework', 'activity'] },
    })
    .returning();
  if (!group) throw new Error('group not created');

  const [student] = await db
    .insert(students)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      fullName: 'Sardor Qodirov',
      searchName: 'sardor qodirov',
    })
    .returning();
  if (!student) throw new Error('student not created');
  studentId = student.id;

  const [guardianRow] = await db
    .insert(guardians)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      userId: parentUserId,
      fullName: 'Ota-ona Test',
      phone: '+998907771122',
    })
    .returning();

  await db.insert(studentGuardians).values({
    studentId,
    guardianId: guardianRow!.id,
    relation: 'father',
  });

  await db.insert(enrollments).values({
    groupId: group.id,
    studentId: student.id,
    startDate: '2026-10-01',
  });

  // 1) To'lov (Daromad hisoboti uchun)
  await db.insert(payments).values({
    branchId: DEFAULT_BRANCH_ID,
    studentId: student.id,
    amount: 1500000n,
    method: 'cash',
  });

  // 2) Qarzdorlik (Aging hisoboti uchun: 15 kun kechikkan)
  const fifteenDaysAgo = new Date(Date.now() - 15 * 86400000).toISOString().slice(0, 10);
  await db.insert(invoices).values({
    branchId: DEFAULT_BRANCH_ID,
    studentId: student.id,
    period: '2026-10',
    dueDate: fifteenDaysAgo,
    total: 800000n,
    status: 'open',
  });

  await db.insert(ledgerEntries).values({
    branchId: DEFAULT_BRANCH_ID,
    studentId: student.id,
    entryType: 'invoice',
    amount: 800000n,
  });

  // 3) Lidlar (Lid hisoboti uchun)
  await db.insert(leads).values([
    {
      branchId: DEFAULT_BRANCH_ID,
      fullName: 'Lid Birinchi',
      searchName: 'lid birinchi',
      phone: '+998901112233',
      source: 'telegram',
      status: 'won',
      studentId: student.id,
    },
    {
      branchId: DEFAULT_BRANCH_ID,
      fullName: 'Lid Ikkinchi',
      searchName: 'lid ikkinchi',
      phone: '+998902223344',
      source: 'telegram',
      status: 'new',
    },
  ]);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-304: ota-ona hisobotidagi Mini App havolasi', () => {
  it('sozlangan bot va MG-04 deep link (`rep_<id>`) — qattiq yozilgan bot nomi emas', async () => {
    const res = await call(
      'GET',
      `reports/parent-digest/preview?studentId=${studentId}`,
      directorToken,
    );
    expect(res.statusCode).toBe(200);
    expect(res.json<{ miniAppUrl: string }>().miniAppUrl).toBe(
      `https://t.me/legendary_test_bot/app?startapp=rep_${studentId}`,
    );
  });
});

describe('T-501: Hisobotlar toʻplami va eksport (FR-DASH-2, 4)', () => {
  it('RBAC: Ota-ona moliya hisobotini koʻrolmaydi (403), Director koʻradi (200)', async () => {
    const forbiddenRes = await call('GET', 'reports/revenue', parentToken);
    expect(forbiddenRes.statusCode).toBe(403);

    const allowedRes = await call('GET', 'reports/revenue', directorToken);
    expect(allowedRes.statusCode).toBe(200);
  });

  it.each(['guardian', 'teacher'] as const)(
    'IDOR: %s markaz hisobotlari va eksportini koʻrolmaydi (403)',
    async (role) => {
      const urls = [
        'reports/attendance',
        'reports/cohort',
        'reports/leads',
        'reports/teacher-performance',
        'reports/attendance/export/excel',
        'reports/attendance/export/pdf',
      ];
      for (const url of urls)
        expect((await call('GET', url, tokens.get(role)!)).statusCode).toBe(403);
    },
  );

  it('FR-FIN-3: finance.view’siz (Admin) moliyaviy hisobot eksporti — 403; operatsion — 200', async () => {
    const admin = tokens.get('admin')!;
    for (const type of ['revenue', 'debt-aging'])
      for (const fmt of ['excel', 'pdf'])
        expect((await call('GET', `reports/${type}/export/${fmt}`, admin)).statusCode).toBe(403);
    expect((await call('GET', 'reports/attendance/export/excel', admin)).statusCode).toBe(200);
  });

  it('IDOR: begona oʻquvchining ota-ona hisoboti — 404 (scope)', async () => {
    const preview = `reports/parent-digest/preview?studentId=${studentId}`;
    for (const role of ['guardian', 'teacher'] as const) {
      expect((await call('GET', preview, tokens.get(role)!)).statusCode).toBe(404);
      const pdf = `reports/parent-digest/${studentId}/pdf`;
      expect((await call('GET', pdf, tokens.get(role)!)).statusCode).toBe(404);
    }
    expect((await call('GET', preview, directorToken)).statusCode).toBe(200);
  });

  it('FR-DASH-2: Daromad hisoboti (oylik guruhlash) toʻgʻri hisoblanadi', async () => {
    const res = await call('GET', 'reports/revenue?groupBy=month', directorToken);
    expect(res.statusCode).toBe(200);

    const body = res.json() as RevenueReportResponse;
    expect(body.items.length).toBeGreaterThanOrEqual(1);
    expect(BigInt(body.totalRevenue)).toBeGreaterThanOrEqual(1500000n);
    expect(body.totalPayments).toBeGreaterThanOrEqual(1);
  });

  it('FR-DASH-2: Qarzdorlik yoshi (aging) hisoboti oʻquvchini overdue (8-30 kun) guruhiga qoʻyadi', async () => {
    const res = await call('GET', 'reports/debt-aging', directorToken);
    expect(res.statusCode).toBe(200);

    const body = res.json() as DebtAgingResponse;
    expect(body.totalDebtors).toBeGreaterThanOrEqual(1);
    expect(body.buckets.overdue.studentCount).toBeGreaterThanOrEqual(1);
    expect(BigInt(body.buckets.overdue.totalDebt)).toBeGreaterThanOrEqual(800000n);

    const debtor = body.debtors.find((d) => d.studentName === 'Sardor Qodirov');
    expect(debtor).toBeDefined();
    expect(debtor?.bucket).toBe('overdue');
    expect(debtor?.daysOverdue).toBeGreaterThanOrEqual(14);
  });

  it('FR-DASH-2: Lid konversiyasi hisoboti manbalar boʻyicha toʻgʻri jamlanadi', async () => {
    const res = await call('GET', 'reports/leads', directorToken);
    expect(res.statusCode).toBe(200);

    const body = res.json() as {
      totalLeads: number;
      totalWon: number;
      overallConversionPercentBp: number;
    };
    expect(body.totalLeads).toBeGreaterThanOrEqual(2);
    expect(body.totalWon).toBeGreaterThanOrEqual(1);
    expect(body.overallConversionPercentBp).toBeGreaterThan(0);
  });

  it('FR-DASH-2: Kohorta saqlanish va ustoz samaradorligi hisobotlari ishlaydi', async () => {
    const cohortRes = await call('GET', 'reports/cohort?monthsCount=6', directorToken);
    expect(cohortRes.statusCode).toBe(200);
    expect(cohortRes.json()).toHaveProperty('cohorts');

    const teacherRes = await call('GET', 'reports/teacher-performance', directorToken);
    expect(teacherRes.statusCode).toBe(200);
    expect(teacherRes.json()).toHaveProperty('items');
  });

  it('FR-DASH-4: Excel eksport (.xlsx) muvaffaqiyatli yuklanadi', async () => {
    const res = await call('GET', 'reports/revenue/export/excel', directorToken);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(res.headers['content-disposition']).toContain('.xlsx');
    expect(res.rawPayload.length).toBeGreaterThan(100);
  });

  it('FR-DASH-4: PDF eksport (.pdf) muvaffaqiyatli yuklanadi', async () => {
    const res = await call('GET', 'reports/revenue/export/pdf', directorToken);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain('.pdf');
    expect(res.rawPayload.length).toBeGreaterThan(100);
  });

  describe('T-304 Haftalik va oylik ota-ona hisobotlari (FR-RPT-2, 3)', () => {
    it('FR-RPT-2, 3: Ota-ona hisobotini oldindan koʻrish (preview) ishlaydi', async () => {
      const res = await call(
        'GET',
        `reports/parent-digest/preview?studentId=${studentId}&period=weekly`,
        directorToken,
      );
      expect(res.statusCode).toBe(200);
      const data = res.json<{
        studentId: string;
        studentName: string;
        periodType: string;
        attendanceRatePercent: number;
        paymentStatus: { status: string };
      }>();

      expect(data.studentId).toBe(studentId);
      expect(data.studentName).toBe('Sardor Qodirov');
      expect(data.periodType).toBe('weekly');
      expect(data.paymentStatus.status).toBe('overdue');
    });

    it('FR-RPT-3: Oylik hisobot PDF formatida muvaffaqiyatli generatsiya qilinadi', async () => {
      const res = await call(
        'GET',
        `reports/parent-digest/${studentId}/pdf?period=monthly`,
        directorToken,
      );
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
      expect(res.headers['content-disposition']).toContain(`parent-report-${studentId}.pdf`);
      expect(res.rawPayload.length).toBeGreaterThan(500);
    });

    it('FR-RPT-2, 3: Ota-onalarga hisobotlarni yuborish (dispatch) muvaffaqiyatli navbatga qoʻyiladi', async () => {
      await addComment(studentId, 'Faol qatnashdi', new Date());
      const res = await call('POST', 'reports/parent-digest/dispatch?period=weekly', directorToken);
      expect(res.statusCode).toBe(201);
      const data = res.json<{ dispatchedCount: number }>();
      expect(data.dispatchedCount).toBeGreaterThanOrEqual(1);
    });

    it('T-544: haftalik xulosada «soʻm» ikki marta chiqmaydi', async () => {
      const rows = await db
        .select({ body: notifications.body })
        .from(notifications)
        .where(eq(notifications.type, 'weekly_parent_report'));
      expect(rows.some((r) => r.body.includes('Qarzdorlik'))).toBe(true);
      for (const r of rows) expect(r.body).not.toMatch(/soʻm\s*soʻm/);
      // Keyingi testlar «maʼlumot yoʻq» holatidan boshlanadi.
      await db.delete(teacherComments);
    });

    it('T-241: dars va baho yoʻq — null (100% yoki 0 emas); hafta — 7 kun', async () => {
      const r = await t.app.get(ParentDigestService).getDigestReport(studentId, 'weekly');
      expect([r.totalLessons, r.attendanceRatePercent, r.averageGrade]).toEqual([0, null, null]);
      expect(r.activityGrade).toBeNull();
      expect((Date.parse(r.periodTo) - Date.parse(r.periodFrom)) / 86_400_000).toBe(6);
    });

    const addComment = async (
      student: string,
      text: string,
      createdAt: Date,
      visibility: 'guardian' | 'internal' = 'guardian',
    ) => {
      const [group] = await db.select().from(groups).limit(1);
      const [author] = await db.select({ id: users.id }).from(users).limit(1);
      await db.insert(teacherComments).values({
        studentId: student,
        groupId: group!.id,
        text,
        visibility,
        createdBy: author!.id,
        createdAt,
      });
    };

    /** Oʻtilgan dars va uy vazifasi bahosi — hisobotda yoziladigan maʼlumot. */
    const addGrade = async (date: string, value: number, createdBy: string) => {
      const [group] = await db.select().from(groups).limit(1);
      const [lesson] = await db
        .insert(lessons)
        .values({ groupId: group!.id, date, startTime: '10:00', endTime: '11:20' })
        .returning();
      await db
        .insert(grades)
        .values({ lessonId: lesson!.id, studentId, value, kind: 'homework', createdBy });
    };

    it('FR-RPT-3: oylik hisobot faqat oyning oxirgi kuni; arxivdagi farzandga yoʻq', async () => {
      const digest = t.app.get(ParentDigestService);
      const today = vi.spyOn(t.app.get<Clock>(CLOCK_TOKEN), 'today');
      try {
        today.mockReturnValue('2026-12-28');
        expect(await digest.dispatchMonthEnd()).toBe(0);
        today.mockReturnValue('2026-12-31');
        expect(await digest.dispatchMonthEnd()).toBe(0); // T-580: maʼlumot yoʻq — xabar yoʻq
        await addGrade('2026-12-10', 80, await createUserWithRole(db, 'teacher', '+998907771144'));
        expect(await digest.dispatchMonthEnd()).toBe(1);
        // Qayta ishga tushsa (worker restarti, ikkinchi ish) — `monthly:…` kaliti takrorni toʻsadi.
        await digest.dispatchMonthEnd();
        // T-546 (Q-42): ota-onaga oʻrin (reyting) ketmaydi — matnda ham, payload'da ham.
        const monthly = await db
          .select({
            title: notifications.title,
            body: notifications.body,
            payload: notifications.payload,
          })
          .from(notifications)
          .where(eq(notifications.type, 'monthly_parent_report'));
        expect(monthly).toHaveLength(1);
        expect(monthly[0]?.title).toContain('Dekabr oyi hisoboti');
        expect(monthly[0]?.body).toContain('80');
        expect(monthly[0]?.body).not.toMatch(/https?:|—|undefined|null/);
        expect(JSON.stringify(monthly)).not.toMatch(/🏆|oʻrni|oʻrin|rank|totalStudents/u);
        await db.update(students).set({ archivedAt: new Date() }).where(eq(students.id, studentId));
        expect(await digest.dispatchMonthEnd()).toBe(0);
      } finally {
        today.mockRestore();
        await db.update(students).set({ archivedAt: null }).where(eq(students.id, studentId));
      }
    });

    it('FR-RPT-2, 3: faqat 0 baho — xabarda qator yoʻq; 0 va 100 — oʻrtacha 50', async () => {
      const digest = t.app.get(ParentDigestService);
      const today = vi.spyOn(t.app.get<Clock>(CLOCK_TOKEN), 'today').mockReturnValue('2027-02-28');
      const createdBy = await createUserWithRole(db, 'teacher', '+998907771133');
      const bodies = async () => {
        await digest.dispatchWeeklyDigest();
        await digest.dispatchMonthlyDigest();
        const rows = await db
          .select({ body: notifications.body, key: notifications.dedupeKey })
          .from(notifications);
        return rows.filter((r) => /^(weekly:2027-02-22|monthly:2027-02-01):/.test(r.key ?? ''));
      };
      try {
        await addGrade('2027-02-25', 0, createdBy);
        // T-580: aytadigan narsa yoʻq — haftalik ham, oylik ham yuborilmaydi (faqat toʻlov qolardi).
        expect(await bodies()).toEqual([]);
        await addGrade('2027-02-26', 100, createdBy);
        const report = await digest.getDigestReport(studentId, 'weekly');
        expect(report.averageGrade).toBe(50);
      } finally {
        today.mockRestore();
      }
    });

    it('haftada maʼlumoti bor farzandniki ketadi; oylikda — oxirgi ochiq izoh, ichki va toʻlov yoʻq', async () => {
      const digest = t.app.get(ParentDigestService);
      const [sibling] = await db
        .insert(students)
        .values({ branchId: DEFAULT_BRANCH_ID, fullName: 'Lola Q', searchName: 'lola q' })
        .returning();
      const [link] = await db.select().from(studentGuardians).limit(1);
      await db
        .insert(studentGuardians)
        .values({ studentId: sibling!.id, guardianId: link!.guardianId, relation: 'father' });
      await addComment(sibling!.id, 'Eski izoh', new Date('2027-03-28T10:00:00+05:00'));
      await addComment(sibling!.id, 'Oxirgi izoh', new Date('2027-03-29T10:00:00+05:00'));
      await addComment(sibling!.id, 'Ichki gap', new Date('2027-03-30T10:00:00+05:00'), 'internal');
      const today = vi.spyOn(t.app.get<Clock>(CLOCK_TOKEN), 'today').mockReturnValue('2027-03-31');
      try {
        await digest.dispatchWeeklyDigest();
        await digest.dispatchMonthlyDigest();
      } finally {
        today.mockRestore();
      }
      const rows = await db
        .select({ body: notifications.body, key: notifications.dedupeKey })
        .from(notifications);
      const march = rows.filter((r) =>
        /^(weekly:2027-03-25|monthly:2027-03-01):/.test(r.key ?? ''),
      );
      expect(march.map((r) => r.key?.split(':')[2])).toEqual([sibling!.id, sibling!.id]);
      const monthly = march.find((r) => r.key?.startsWith('monthly:'))!.body;
      expect(monthly).toBe('📝 Ustoz izohi: Oxirgi izoh');
      expect(JSON.stringify(march)).not.toContain('Ichki gap');
    });
  });
});
