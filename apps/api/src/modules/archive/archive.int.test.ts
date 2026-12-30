import type { ArchiveResponse, PayrollStaffOption, RoleCode } from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  enrollments,
  invoices,
  outboxEvents,
  seed,
} from '@lg/db';
import { formatDateToYmd } from '@lg/domain';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { EventHandlers } from '../outbox/index.js';

// T-605: «oʻchirish» — arxivga koʻchadi, hisobga kirmaydi, qaytarsa boʻladi.
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let teacherId: string;
let teacher: string;
let courseId: string;
let groupId: string;
const today = formatDateToYmd(new Date());

let key = 0;
type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';
const call = (method: Method, url: string, payload?: object, token = tokens.get('director')!) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    ...(payload ? { payload } : {}),
    headers: { authorization: `Bearer ${token}`, 'idempotency-key': `ar-${process.pid}-${++key}` },
  });
const idOf = async (url: string, body: object, token?: string) => {
  const res = await call('POST', url, body, token);
  expect(res.statusCode, res.body).toBe(201);
  return res.json<{ id: string }>().id;
};
const archived = async (kind: string, token?: string) =>
  (await call('GET', `archive/${kind}`, undefined, token)).json<ArchiveResponse>().items;
const restore = (kind: string, id: string, token?: string) =>
  call('POST', `archive/${kind}/${id}/restore`, undefined, token);
const count = async (table: string) => {
  const rows = await db.execute(sql.raw(`SELECT count(*)::int AS n FROM ${table}`));
  return (rows as unknown as { rows?: { n: number }[] }).rows?.[0]?.n ?? (rows as never)[0]['n'];
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  teacherId = await createUserWithRole(db, 'teacher', '+998901110077');
  teacher = await tokenFor(t, db, teacherId, 'teacher');
  courseId = await idOf('courses', {
    name: 'Arxiv kursi',
    defaultMonthlyPrice: '600000',
    lessonDurationMin: 90,
  });
  groupId = await idOf('groups', {
    courseId,
    name: 'A-1',
    teachers: [{ teacherId, role: 'main' }],
    maxStudents: 20,
    startDate: today,
  });
});
afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

it('arxiv yoʻllari ruxsatsiz — 403', async () => {
  const parent = tokens.get('guardian')!;
  const id = '00000000-0000-4000-8000-000000000001';
  for (const kind of ['expense', 'contract', 'oral_check', 'payment_card', 'enrollment']) {
    expect((await call('GET', `archive/${kind}`, undefined, parent)).statusCode).toBe(403);
    expect((await restore(kind, id, parent)).statusCode).toBe(403);
  }
  expect((await call('GET', 'archive/expense', undefined, teacher)).statusCode).toBe(403);
});

it('xarajat: hisobotdan chiqadi, qaytarilsa oʻsha summa qaytadi; ikkinchi marta — 404', async () => {
  const month = today.slice(0, 7);
  const total = async () =>
    (await call('GET', `finance/pnl?period=${month}`)).json<{ expenses: string }>().expenses;
  const id = await idOf('expenses', { category: 'supplies', amount: '250000', date: today });
  const before = await total();
  expect((await call('DELETE', `expenses/${id}`)).statusCode).toBe(200);
  expect(await total()).not.toBe(before);

  const [item] = await archived('expense');
  expect(item).toMatchObject({ category: 'supplies', amount: '250000', date: today });
  expect((await restore('expense', item!.id)).statusCode).toBe(201);
  expect(await total()).toBe(before);
  expect(await archived('expense')).toEqual([]);
  expect((await restore('expense', item!.id)).statusCode).toBe(404);
});

it('shartnoma: qaytadi; oʻrniga yangisi kiritilgan boʻlsa — 409', async () => {
  const staff = (await call('GET', 'payroll/staff')).json<PayrollStaffOption[]>();
  expect(staff.length).toBeGreaterThan(0);
  const body = {
    teacherId,
    type: 'fixed',
    fixedAmount: '3000000',
    percentBp: 0,
    perLessonRate: '0',
    base: 'collected',
    validFrom: '2026-01-01',
  };
  const id = await idOf('payroll/contracts', body);
  expect((await call('DELETE', `payroll/contracts/${id}`)).statusCode).toBe(204);
  const [item] = await archived('contract');
  expect((await restore('contract', item!.id)).statusCode).toBe(201);
  expect(await count('teacher_contracts')).toBe(1);

  await call('DELETE', `payroll/contracts/${id}`);
  await idOf('payroll/contracts', { ...body, fixedAmount: '4000000' });
  const [again] = await archived('contract');
  const res = await restore('contract', again!.id);
  expect([res.statusCode, res.json<{ code: string }>().code]).toEqual([409, 'ARCHIVE_CONFLICT']);
  expect(await count('teacher_contracts')).toBe(1);
});

it('BR-48: savol-javob belgilari bilan qaytadi; begona ustoz koʻrmaydi', async () => {
  const studentId = await idOf('students', { fullName: 'Savol Bola' });
  await idOf('enrollments', { studentId, groupId, startDate: today });
  const marks = [{ studentId, passed: true, note: 'Yaxshi' }];
  const id = await idOf('oral-checks', { groupId, topic: 'Mavzu', date: today, marks }, teacher);
  expect((await call('DELETE', `oral-checks/${id}`, undefined, teacher)).statusCode).toBe(200);
  expect(await count('oral_check_marks')).toBe(0);

  const otherId = await createUserWithRole(db, 'teacher', '+998901110088');
  const other = await tokenFor(t, db, otherId, 'teacher');
  expect(await archived('oral_check', other)).toEqual([]);
  const [item] = await archived('oral_check', teacher);
  expect(item).toMatchObject({ title: 'Mavzu', detail: 'A-1' });
  expect((await restore('oral_check', item!.id, other)).statusCode).toBe(404);
  expect((await restore('oral_check', item!.id, teacher)).statusCode).toBe(201);
  expect(await count('oral_check_marks')).toBe(1);
});

it('toʻlov kartasi: roʻyxatdan olinsa arxivda, qaytarilsa asosiy boʻlmay qoʻshiladi', async () => {
  const card = (n: number, isPrimary: boolean) => ({
    id: `00000000-0000-4000-8000-00000000000${n}`,
    cardNumber: `860000000000000${n}`,
    holderName: 'Egasi',
    bankName: 'Bank',
    isPrimary,
  });
  const save = (paymentCards: object[]) => call('PATCH', 'settings', { paymentCards });
  const cards = async () =>
    (await call('GET', 'settings')).json<{ paymentCards: { isPrimary: boolean }[] }>().paymentCards;
  expect((await save([card(1, true), card(2, false)])).statusCode).toBe(200);
  await save([card(2, true)]);
  const [item] = await archived('payment_card');
  expect(item?.title).toBe('8600000000000001');
  expect((await restore('payment_card', item!.id)).statusCode).toBe(201);
  expect((await cards()).map((c) => c.isPrimary)).toEqual([true, false]);
});

describe('BR-12/Q-96: guruhdan butunlay olib tashlash', () => {
  const deliver = async (enrollmentId: string) => {
    const rows = await db.select().from(outboxEvents);
    const ev = rows.find(
      (r) =>
        r.type === 'EnrollmentCreated' &&
        (r.payload as { enrollmentId: string }).enrollmentId === enrollmentId,
    );
    await t.app.get(EventHandlers).dispatch({
      eventId: ev!.id,
      type: 'EnrollmentCreated',
      payload: ev!.payload as { enrollmentId: string; studentId: string },
      occurredAt: new Date().toISOString(),
    });
  };

  it('qaytarilsa aʼzolik va qarz oldingidek; qayta yozilgan boʻlsa — 409', async () => {
    const studentId = await idOf('students', { fullName: 'Arxiv Bola' });
    const startDate = `${today.slice(0, 7)}-01`;
    const e = await idOf('enrollments', { studentId, groupId, startDate });
    await deliver(e);
    const invoice = async () => {
      const [inv] = await db.select().from(invoices).where(eq(invoices.studentId, studentId));
      return [inv?.total, inv?.status];
    };
    const before = await invoice();
    expect((await call('DELETE', `billing/enrollments/${e}`)).statusCode).toBe(204);
    expect(await invoice()).toEqual([0n, 'void']);

    const [item] = await archived('enrollment');
    expect(item).toMatchObject({ title: 'Arxiv Bola', detail: 'A-1', date: startDate });
    expect((await restore('enrollment', item!.id)).statusCode).toBe(201);
    expect(await invoice()).toEqual(before);
    const rows = await db.select().from(enrollments).where(eq(enrollments.id, e));
    expect(rows).toHaveLength(1);
    await expectMoneyInvariants(db);

    await call('DELETE', `billing/enrollments/${e}`);
    await idOf('enrollments', { studentId, groupId, startDate });
    const [again] = await archived('enrollment');
    const res = await restore('enrollment', again!.id);
    expect([res.statusCode, res.json<{ code: string }>().code]).toEqual([409, 'ARCHIVE_CONFLICT']);
    expect(await invoice()).toEqual([0n, 'void']);
  });
});
