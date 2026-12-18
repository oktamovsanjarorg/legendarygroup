import { DEFAULT_BRANCH_ID, type RevenueReportResponse, type RoleCode } from '@lg/contracts';
import {
  closeDb,
  courses,
  createDb,
  type Database,
  enrollments,
  groups,
  groupTeachers,
  invoiceLines,
  invoices,
  paymentAllocations,
  payments,
  seed,
  students,
} from '@lg/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

// BR-49 (T-521): har to'lov guruhga yoziladi; kesimlar — joy, fan, ustoz, guruh.
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
const id = { owner: '', teacher: '', chelak: '', shahar: '', ingliz: '', plain: '' };
let ownerToken = '';
let teacherToken = '';

const get = async (query: string, token = ownerToken) => {
  const res = await t.app.inject({
    method: 'GET',
    url: `/api/reports/${query}`,
    headers: { authorization: `Bearer ${token}` },
  });
  return { status: res.statusCode, body: res.json<RevenueReportResponse>() };
};
const JULY = 'from=2026-07-01&to=2026-07-31';
const rows = async (query: string, token?: string) =>
  (await get(`revenue?${JULY}&${query}`, token)).body.items.map((i) => [i.name, i.totalRevenue]);

async function makeGroup(name: string, labels: object, teacherId: string | null): Promise<string> {
  const [course] = await db.select().from(courses).limit(1);
  const [g] = await db
    .insert(groups)
    .values({
      courseId: course!.id,
      name,
      ...labels,
      monthlyPrice: 600_000n,
      maxStudents: 50,
      startDate: '2026-01-01',
      gradingConfig: { scale: '0_5', kinds: [] },
    })
    .returning();
  if (teacherId)
    await db
      .insert(groupTeachers)
      .values({ groupId: g!.id, teacherId, role: 'main', fromDate: '2026-01-01' });
  return g!.id;
}

async function makeStudent(groupIds: string[]): Promise<{ id: string; enrollments: string[] }> {
  const [s] = await db
    .insert(students)
    .values({ fullName: 'Sinov', searchName: 'sinov' })
    .returning();
  const list = groupIds.map((groupId) => ({ groupId, studentId: s!.id, startDate: '2026-07-01' }));
  const made = await db.insert(enrollments).values(list).returning();
  return { id: s!.id, enrollments: made.map((e) => e.id) };
}

async function pay(studentId: string, amount: bigint, at: string, reversalOf?: string) {
  const [p] = await db
    .insert(payments)
    .values({ studentId, amount, method: 'cash', paidAt: new Date(at), reversalOf })
    .returning();
  return p!.id;
}

async function invoice(studentId: string, lines: [string, bigint][]): Promise<string[]> {
  const total = lines.reduce((s, [, a]) => s + a, 0n);
  const [inv] = await db
    .insert(invoices)
    .values({ studentId, period: '2026-07', dueDate: '2026-07-10', total })
    .returning();
  const made = await db
    .insert(invoiceLines)
    .values(
      lines.map(([enrollmentId, amount]) => ({
        invoiceId: inv!.id,
        enrollmentId,
        amount,
        kind: 'tuition' as const,
        description: 'Iyul',
      })),
    )
    .returning();
  return made.map((l) => l.id);
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  await db.insert(courses).values({
    branchId: DEFAULT_BRANCH_ID,
    name: 'Umumiy',
    defaultMonthlyPrice: 1n,
    lessonDurationMin: 60,
  });
  id.owner = await createUserWithRole(db, 'director');
  id.teacher = await createUserWithRole(db, 'teacher');
  ownerToken = await tokenFor(t, db, id.owner, 'director');
  teacherToken = await tokenFor(t, db, id.teacher, 'teacher');
  id.chelak = await makeGroup('Ch-1', { place: 'Chelak', subject: 'Kimyo' }, id.owner);
  id.shahar = await makeGroup('Sh-1', { place: 'Shahar', subject: 'Kimyo' }, id.teacher);
  id.ingliz = await makeGroup('Ch-2', { place: 'Chelak', subject: 'Ingliz tili' }, id.teacher);
  id.plain = await makeGroup('Belgisiz', {}, null);

  // Chelak kimyo: hali hisob yo'q — avans yagona guruhga.
  const a = await makeStudent([id.chelak]);
  await pay(a.id, 600_000n, '2026-07-02T06:00:00Z');
  // Ikki joyda o'qiydi: bitta to'lov hisob qatorlari bo'yicha bo'linadi, ortig'i — aniqlanmagan.
  const b = await makeStudent([id.shahar, id.ingliz]);
  const lines = await invoice(b.id, [
    [b.enrollments[0]!, 500_000n],
    [b.enrollments[1]!, 300_000n],
  ]);
  const both = await pay(b.id, 900_000n, '2026-07-03T06:00:00Z');
  await db.insert(paymentAllocations).values([
    { paymentId: both, invoiceLineId: lines[0]!, amount: 500_000n },
    { paymentId: both, invoiceLineId: lines[1]!, amount: 300_000n },
  ]);
  // Belgisi qo'yilmagan, ustozsiz guruh; o'qish boshlanishidan oldin to'lagan.
  const c = await makeStudent([id.plain]);
  await pay(c.id, 100_000n, '2026-06-30T20:00:00Z'); // Toshkentda 1-iyul
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('BR-49: tushum kesimlari', () => {
  it('joy va fan: Chelak kimyo ≠ shahar kimyo; jami har kesimda bir xil', async () => {
    expect(await rows('groupBy=place')).toEqual([
      ['Chelak', '900000'],
      ['Shahar', '500000'],
      ['', '100000'],
      ['', '100000'],
    ]);
    expect((await rows('groupBy=subject')).slice(0, 3)).toEqual([
      ['Kimyo · Chelak', '600000'],
      ['Kimyo · Shahar', '500000'],
      ['Ingliz tili · Chelak', '300000'],
    ]);
    for (const by of ['month', 'place', 'subject', 'teacher', 'group', 'course']) {
      const { body } = await get(`revenue?${JULY}&groupBy=${by}`);
      expect([by, body.totalRevenue, body.totalPayments]).toEqual([by, '1600000', 3]);
      expect(body.items.reduce((s, i) => s + BigInt(i.totalRevenue), 0n)).toBe(1_600_000n);
    }
  });

  it('belgisiz guruh (`unset`) va guruhi aniqlanmagan pul (`unassigned`) — alohida', async () => {
    const { body } = await get(`revenue?${JULY}&groupBy=place`);
    expect(
      body.items
        .filter((i) => i.name === '')
        .map((i) => i.id)
        .sort(),
    ).toEqual(['unassigned', 'unset']);
  });

  it('egasining oʻz guruhlari ustoz kesimida alohida belgilanadi', async () => {
    const { body } = await get(`revenue?${JULY}&groupBy=teacher`);
    expect(body.items.find((i) => i.id === id.owner)).toMatchObject({
      own: true,
      totalRevenue: '600000',
    });
    const other = body.items.find((i) => i.id === id.teacher);
    expect(other?.totalRevenue).toBe('800000');
    expect(other?.own).toBeUndefined();
  });

  it('filtr: joy + ustoz birga; jami ham filtrlangan', async () => {
    expect(await rows('groupBy=group&place=Chelak')).toEqual([
      ['Ch-1', '600000'],
      ['Ch-2', '300000'],
    ]);
    const { body } = await get(
      `revenue?${JULY}&groupBy=month&place=Chelak&teacherId=${id.teacher}`,
    );
    expect([body.totalRevenue, body.items.length]).toEqual(['300000', 1]);
    expect((await get(`revenue?${JULY}&place=Yoʻq`)).body.totalRevenue).toBe('0');
  });

  it('storno — asl toʻlov yozilgan guruh va ustozdan, oʻz oyida', async () => {
    const s = await makeStudent([id.chelak]);
    const wrong = await pay(s.id, 200_000n, '2026-08-05T06:00:00Z');
    await db
      .insert(enrollments)
      .values({ groupId: id.shahar, studentId: s.id, startDate: '2026-08-20' });
    await pay(s.id, -200_000n, '2026-09-01T06:00:00Z', wrong);
    const month = async (m: string) =>
      (await get(`revenue?from=${m}&to=${m}&groupBy=group`)).body.items.map((i) => [
        i.name,
        i.totalRevenue,
        i.paymentCount,
      ]);
    expect(await month('2026-08')).toEqual([['Ch-1', '200000', 0]]);
    expect(await month('2026-09')).toEqual([['Ch-1', '-200000', 0]]);
  });
});

describe('BR-49: ustozga faqat oʻziniki', () => {
  it('/revenue/my — oʻz guruhlari; boshqa ustoz soʻralsa ham oʻzgarmaydi', async () => {
    const own = await get(`revenue/my?${JULY}`, teacherToken);
    expect(own.body.items.map((i) => [i.name, i.totalRevenue])).toEqual([
      ['Sh-1', '500000'],
      ['Ch-2', '300000'],
    ]);
    expect(own.body.totalRevenue).toBe('800000');
    const forged = await get(`revenue/my?${JULY}&teacherId=${id.owner}`, teacherToken);
    expect(forged.body.totalRevenue).toBe('800000');
  });

  it('RBAC: umumiy tushum — ustoz va adminga 403; /my — ota-ona va oʻquvchiga 403', async () => {
    for (const role of ['teacher', 'admin', 'guardian', 'student'] as const)
      expect((await get('revenue?groupBy=place', tokens.get(role)!)).status, role).toBe(403);
    for (const role of ['guardian', 'student', 'admin'] as const)
      expect((await get('revenue/my', tokens.get(role)!)).status, role).toBe(403);
  });
});
