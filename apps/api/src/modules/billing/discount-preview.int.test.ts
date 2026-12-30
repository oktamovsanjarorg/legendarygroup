import type { DiscountPreview, RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, invoiceLines, invoices, seed } from '@lg/db';
import type { Clock } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

/** BR-18: chegirma saqlashdan oldin keyingi oy summasi — yozuv yoʻq. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let enrollmentId = '';
let studentId = '';

const call = (method: 'GET' | 'POST', url: string, role: RoleCode, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    ...(payload ? { payload } : {}),
    headers: { authorization: `Bearer ${tokens.get(role) ?? ''}` },
  });
const create = async (url: string, body: object) =>
  (await call('POST', url, 'director', body)).json<{ id: string }>().id;
const preview = (percent: number, role: RoleCode = 'director') =>
  call('GET', `billing/discounts/preview?enrollmentId=${enrollmentId}&percent=${percent}`, role);
const bill = async (period: string, amount: bigint) => {
  const [inv] = await db
    .insert(invoices)
    .values({ studentId, period, dueDate: `${period}-10`, total: amount, status: 'open' })
    .returning();
  await db
    .insert(invoiceLines)
    .values({ invoiceId: inv!.id, enrollmentId, amount, description: period, kind: 'tuition' });
};

beforeAll(async () => {
  t = await createRealTestApp();
  vi.spyOn(t.app.get<Clock>(CLOCK_TOKEN), 'today').mockReturnValue('2026-12-20');
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const courseId = await create('courses', {
    name: 'Chegirma kursi',
    defaultMonthlyPrice: '800000',
    lessonDurationMin: 80,
  });
  const groupId = await create('groups', {
    courseId,
    name: 'CH-1',
    maxStudents: 10,
    startDate: '2026-10-01',
    monthlyPrice: '800000',
  });
  studentId = await create('students', { fullName: 'Sinov Oʻquvchi' });
  enrollmentId = await create('enrollments', { studentId, groupId, startDate: '2026-12-01' });
});
afterAll(async () => {
  vi.restoreAllMocks();
  await closeDb(db);
  await t.close();
});

describe('BR-18: chegirma oldindan koʻrinishi', () => {
  it('keyingi oy narxi; hisobi yoʻq shu oy — null', async () => {
    const res = await preview(10);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json<DiscountPreview>()).toEqual({
      period: '2027-01',
      before: '800000',
      after: '720000',
      current: null,
    });
  });

  it('yozilgan oylar oʻzgarmaydi — birinchi yozilmagan oydan', async () => {
    await bill('2026-12', 800_000n);
    await bill('2027-01', 800_000n);
    expect((await preview(25)).json<DiscountPreview>()).toEqual({
      period: '2027-02',
      before: '800000',
      after: '600000',
      current: { period: '2026-12', amount: '800000' },
    });
    const rows = await db
      .select()
      .from(invoiceLines)
      .where(eq(invoiceLines.enrollmentId, enrollmentId));
    expect(rows.map((r) => r.amount)).toEqual([800_000n, 800_000n]);
  });

  it('forbidden: chegirma huquqi yoʻq', async () => {
    for (const role of ['teacher', 'guardian', 'student'] as const)
      expect((await preview(10, role)).statusCode).toBe(403);
  });
});
