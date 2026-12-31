import type { FreezePreview, RoleCode, TransferPreview } from '@lg/contracts';
import { closeDb, createDb, type Database, invoiceLines, invoices, lessons, seed } from '@lg/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

/** BR-4/BR-9: koʻchirish va muzlatishdan oldingi koʻrsatkichlar — yozuv yoʻq. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let enrollmentId = '';
let studentId = '';
let toGroupId = '';
let fromGroupId = '';

const call = (method: 'GET' | 'POST', url: string, role: RoleCode, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    ...(payload ? { payload } : {}),
    headers: { authorization: `Bearer ${tokens.get(role) ?? ''}` },
  });
const create = async (url: string, body: object) =>
  (await call('POST', url, 'director', body)).json<{ id: string }>().id;
const transfer = (role: RoleCode = 'director') =>
  call(
    'GET',
    `billing/transfer-preview?enrollmentId=${enrollmentId}&toGroupId=${toGroupId}&date=2026-12-15`,
    role,
  );
const freeze = (to: string, role: RoleCode = 'director') =>
  call('GET', `billing/freeze-preview?enrollmentId=${enrollmentId}&from=2026-12-05&to=${to}`, role);

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const courseId = await create('courses', {
    name: 'Koʻchirish kursi',
    defaultMonthlyPrice: '600000',
    lessonDurationMin: 80,
  });
  const group = (name: string, monthlyPrice: string) =>
    create('groups', {
      courseId,
      name,
      maxStudents: 10,
      startDate: '2026-10-01',
      monthlyPrice,
    });
  fromGroupId = await group('KA-1', '600000');
  toGroupId = await group('KA-2', '800000');
  studentId = await create('students', { fullName: 'Sinov Oʻquvchi' });
  enrollmentId = await create('enrollments', {
    studentId,
    groupId: fromGroupId,
    startDate: '2026-12-01',
  });
  await db.insert(lessons).values(
    ['01', '08', '15', '22', '29'].map((d) => ({
      groupId: fromGroupId,
      date: `2026-12-${d}`,
      startTime: '14:00',
      endTime: '15:20',
    })),
  );
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('BR-4: koʻchirish oldindan', () => {
  it('yozilmagan oy — faqat keyingi oy narxi', async () => {
    const res = await transfer();
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json<TransferPreview>()).toEqual({
      kept: null,
      next: { period: '2027-01', amount: '800000' },
    });
  });

  it('yozilgan oy eski guruhda qoladi', async () => {
    const [inv] = await db
      .insert(invoices)
      .values({
        studentId,
        period: '2026-12',
        dueDate: '2026-12-10',
        total: 600_000n,
        status: 'open',
      })
      .returning();
    await db.insert(invoiceLines).values({
      invoiceId: inv!.id,
      enrollmentId,
      amount: 600_000n,
      description: 'dekabr',
      kind: 'tuition',
    });
    expect((await transfer()).json<TransferPreview>().kept).toEqual({
      period: '2026-12',
      amount: '600000',
    });
  });

  it('forbidden', async () => {
    for (const role of ['teacher', 'guardian', 'student'] as const)
      expect((await transfer(role)).statusCode).toBe(403);
  });
});

describe('BR-9: muzlatish oldindan', () => {
  it('davrga tushgan darslar; jadval yetmasa — null', async () => {
    expect((await freeze('2026-12-22')).json<FreezePreview>()).toEqual({ lessons: 3 });
    expect((await freeze('2027-01-20')).json<FreezePreview>()).toEqual({ lessons: null });
  });

  it('forbidden', async () => {
    for (const role of ['teacher', 'guardian', 'student'] as const)
      expect((await freeze('2026-12-22', role)).statusCode).toBe(403);
  });
});
