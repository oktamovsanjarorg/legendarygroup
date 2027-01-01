import type { RoleCode } from '@lg/contracts';
import { auditLogs, closeDb, createDb, type Database, enrollments, seed } from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let groupId = '';
let groupB = '';
const today = formatDateToYmd(new Date());
const start = addDays(today, -30);

const call = (
  method: 'GET' | 'POST' | 'DELETE',
  url: string,
  payload?: object,
  role: RoleCode | null = 'admin',
) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: role ? { authorization: `Bearer ${tokens.get(role) ?? ''}` } : {},
  });
const idOf = async (url: string, body: object) =>
  (await call('POST', url, body)).json<{ id: string }>().id;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const course = await idOf('courses', {
    name: 'Arxiv kursi',
    defaultMonthlyPrice: '500000',
    lessonDurationMin: 90,
  });
  const group = (name: string) =>
    idOf('groups', { courseId: course, name, maxStudents: 10, startDate: start });
  groupId = await group('A-1');
  groupB = await group('A-2');
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('Arxivlash va faol guruh (FR-STU-6, Q-93)', () => {
  it('guruhda turgan oʻquvchi arxivlanmaydi — 409; chiqarilgandan keyin arxivlanadi', async () => {
    const id = await idOf('students', { fullName: 'Guruhli Testov' });
    const enr = await idOf('enrollments', { studentId: id, groupId, startDate: start });

    const blocked = await call('POST', `students/${id}/archive`);
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json<{ code: string }>().code).toBe('STUDENT_HAS_ACTIVE_GROUPS');

    const end = await call('POST', `enrollments/${enr}/end`, { endDate: today, reason: 'left' });
    expect(end.statusCode).toBeLessThan(300);
    expect((await call('POST', `students/${id}/archive`)).statusCode).toBe(200);
  });

  it('kelajak sanada chiqariladigan aʼzolik ham faol — 409', async () => {
    const id = await idOf('students', { fullName: 'Kelajak Testov' });
    const enr = await idOf('enrollments', { studentId: id, groupId, startDate: start });
    await call('POST', `enrollments/${enr}/end`, { endDate: addDays(today, 10), reason: 'left' });
    expect((await call('POST', `students/${id}/archive`)).statusCode).toBe(409);
  });

  it('T-637: butunlay oʻchirish yoʻli yoʻq — arxivdagi oʻquvchi Director soʻrovida ham qoladi', async () => {
    const id = await idOf('students', { fullName: 'Qoladigan Testov' });
    expect((await call('POST', `students/${id}/archive`)).statusCode).toBe(200);
    expect((await call('DELETE', `students/${id}`, undefined, 'director')).statusCode).toBe(404);
    expect((await call('GET', `students/${id}`, undefined, 'director')).statusCode).toBe(200);
  });

  it('guruhsiz oʻquvchi — arxivlanadi', async () => {
    const id = await idOf('students', { fullName: 'Guruhsiz Testov' });
    expect((await call('POST', `students/${id}/archive`)).statusCode).toBe(200);
  });
});

describe('«Ketdi» (T-530, FR-STU-3, FR-STU-6): chiqarish + arxiv bitta amalda', () => {
  const enrollmentsOf = (id: string) =>
    db.select().from(enrollments).where(eq(enrollments.studentId, id));
  const leave = (id: string, endDate: string, role?: RoleCode | null) =>
    call('POST', `students/${id}/leave`, { endDate }, role);

  it('ikki guruhdan ham shu kuni chiqadi va arxivga oʻtadi; audit yoziladi; takror — 409', async () => {
    const id = await idOf('students', { fullName: 'Ketgan Testov' });
    await idOf('enrollments', { studentId: id, groupId, startDate: start });
    await idOf('enrollments', { studentId: id, groupId: groupB, startDate: addDays(today, -9) });
    const day = addDays(today, -2);

    const res = await leave(id, day);
    expect(res.statusCode).toBe(200);
    expect(res.json<{ archivedAt: string | null }>().archivedAt).not.toBeNull();
    const rows = await enrollmentsOf(id);
    expect(rows.map((e) => [e.endDate, e.endReason])).toEqual([
      [day, 'left'],
      [day, 'left'],
    ]);
    const ids = [id, ...rows.map((e) => e.id)];
    const log = await db.select().from(auditLogs).where(inArray(auditLogs.entityId, ids));
    const actions = log.map((a) => a.action);
    expect(actions.filter((a) => a === 'enrollment.end')).toHaveLength(2);
    expect(actions).toContain('student.archive');

    const again = await leave(id, day);
    expect([again.statusCode, again.json<{ code: string }>().code]).toEqual([
      409,
      'ALREADY_ARCHIVED',
    ]);
  });

  it('sabab va izoh aʼzolikka yoziladi (yagona guruh: «Kursni tugatdi»)', async () => {
    const id = await idOf('students', { fullName: 'Tugatgan Testov' });
    await idOf('enrollments', { studentId: id, groupId, startDate: start });
    const body = { endDate: today, reason: 'finished', note: 'sertifikat oldi' };
    expect((await call('POST', `students/${id}/leave`, body)).statusCode).toBe(200);
    expect((await enrollmentsOf(id)).map((e) => e.endReason)).toEqual(['finished']);
  });

  it('Q-93: kelajak sana — 400; kelgan kundan oldin — 400 va hech narsa oʻzgarmaydi', async () => {
    const id = await idOf('students', { fullName: 'Sanasi Testov' });
    await idOf('enrollments', { studentId: id, groupId, startDate: start });
    await idOf('enrollments', { studentId: id, groupId: groupB, startDate: today });

    const future = await leave(id, addDays(today, 1));
    expect([future.statusCode, future.json<{ code: string }>().code]).toEqual([
      400,
      'LEAVE_IN_FUTURE',
    ]);
    // Birinchi guruh uchun sana toʻgʻri, ikkinchisi uchun — yoʻq: yarim holat qolmaydi
    expect((await leave(id, addDays(today, -1))).statusCode).toBe(400);
    expect((await enrollmentsOf(id)).every((e) => e.endDate === null)).toBe(true);
    const card = await call('GET', `students/${id}`);
    expect(card.json<{ archivedAt: string | null }>().archivedAt).toBeNull();
  });

  it('kelajakka rejalashtirilgan chiqish — 409, tegilmaydi (Q-93)', async () => {
    const id = await idOf('students', { fullName: 'Rejali Testov' });
    const enr = await idOf('enrollments', { studentId: id, groupId, startDate: start });
    const later = addDays(today, 10);
    await call('POST', `enrollments/${enr}/end`, { endDate: later, reason: 'left' });
    expect((await leave(id, today)).statusCode).toBe(409);
    expect((await enrollmentsOf(id))[0]?.endDate).toBe(later);
  });

  it('ruxsat: ustoz, ota-ona, oʻquvchi — 403; tokensiz — 401; yoʻq oʻquvchi — 404', async () => {
    const id = await idOf('students', { fullName: 'Ruxsat Testov' });
    for (const role of ['teacher', 'guardian', 'student'] as const)
      expect((await leave(id, today, role)).statusCode).toBe(403);
    expect((await leave(id, today, null)).statusCode).toBe(401);
    expect((await leave('01900000-0000-7000-8000-00000000dead', today)).statusCode).toBe(404);
  });
});
