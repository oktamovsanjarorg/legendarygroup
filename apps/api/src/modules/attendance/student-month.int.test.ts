import type { RoleCode, StudentMonth } from '@lg/contracts';
import {
  attendance,
  closeDb,
  createDb,
  type Database,
  guardians,
  lessons,
  seed,
  students,
} from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

/** GET /attendance/students/:id/month (R-02a): nur tasmasi va hozirgi dars, doira bilan. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
const tok = { parent: '', student: '', stranger: '' };
const s = { own: '', foreign: '' };
const today = formatDateToYmd(new Date());
const month = today.slice(0, 7);
const first = `${month}-01`;

const get = (url: string, token?: string) =>
  t.app.inject({
    method: 'GET',
    url: `/api/${url}`,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
const post = async (url: string, payload: object) =>
  (
    await t.app.inject({
      method: 'POST',
      url: `/api/${url}`,
      payload,
      headers: { authorization: `Bearer ${tokens.get('admin')!}` },
    })
  ).json<{ id: string; guardians: { guardianId: string }[] }>();

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const course = await post('courses', {
    name: 'IELTS',
    defaultMonthlyPrice: '650000',
    lessonDurationMin: 90,
  });
  const start = addDays(first, -40);
  const group = await post('groups', {
    courseId: course.id,
    name: 'IELTS 7.0',
    maxStudents: 12,
    startDate: start,
  });
  const own = await post('students', {
    fullName: 'Aliyeva Madina',
    guardians: [{ fullName: 'Ona', phone: '+998935552001', relation: 'mother' }],
  });
  s.own = own.id;
  s.foreign = (await post('students', { fullName: 'Begona Bola' })).id;
  for (const id of [s.own, s.foreign])
    await post('enrollments', { studentId: id, groupId: group.id, startDate: start });

  // Oʻtgan sanaga API orqali dars qoʻyib boʻlmaydi (LESSON_IN_PAST) — toʻgʻridan-toʻgʻri.
  const marker = await createUserWithRole(db, 'admin');
  const at = (date: string, startTime: string, endTime: string) => ({
    groupId: group.id,
    date,
    startTime,
    endTime,
  });
  const cancelled = {
    status: 'cancelled',
    cancelSource: 'manual',
    cancelledAt: new Date(),
  } as const;
  const rows = await db
    .insert(lessons)
    .values([
      at(addDays(first, -1), '10:00', '11:30'),
      at(first, '10:00', '11:30'),
      at(first, '15:00', '16:30'),
      { ...at(first, '18:00', '19:30'), ...cancelled },
      at(today, '00:00', '23:59'),
    ])
    .returning({ id: lessons.id });
  const statuses = ['absent', 'present', 'late'] as const;
  await db.insert(attendance).values(
    statuses.map((status, i) => ({
      lessonId: rows[i]!.id,
      studentId: s.own,
      status,
      lateMinutes: status === 'late' ? 5 : null,
      markedBy: marker,
    })),
  );

  const parentId = await createUserWithRole(db, 'guardian', '+998935552001');
  await db
    .update(guardians)
    .set({ userId: parentId })
    .where(eq(guardians.id, own.guardians[0]!.guardianId));
  tok.parent = await tokenFor(t, db, parentId, 'guardian');
  const studentUser = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId: studentUser }).where(eq(students.id, s.own));
  tok.student = await tokenFor(t, db, studentUser, 'student');
  tok.stranger = tokens.get('guardian')!;
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('GET /attendance/students/:id/month (R-02a)', () => {
  it('ota-ona: joriy oy tasmasi (oʻtgan oy va bekor qilingan darssiz) va bugungi dars', async () => {
    const res = await get(`attendance/students/${s.own}/month`, tok.parent);
    expect(res.statusCode).toBe(200);
    const body = res.json<StudentMonth>();
    expect(body.month).toBe(month);
    const lights = body.lessons.map((l) => l.light);
    // Oyning 1-kuni bugun boʻlsa, bugungi 00:00 darsi tasmada birinchi turadi.
    expect(lights.filter((l) => l !== 'pending')).toEqual(['present', 'late']);
    expect(lights).toHaveLength(3);
    expect([body.held, body.attended]).toEqual([2, 2]);
    expect(body.current).toMatchObject({
      date: today,
      phase: 'during',
      groupName: 'IELTS 7.0',
      status: null,
    });
  });

  it('oʻtgan oy: «kelmadi» koʻrinadi, hozirgi dars yoʻq; oʻquvchi oʻzini, xodim kartani koʻradi', async () => {
    const prev = addDays(first, -1).slice(0, 7);
    for (const token of [tok.student, tokens.get('admin')!, tokens.get('director')!]) {
      const res = await get(`attendance/students/${s.own}/month?month=${prev}`, token);
      expect(res.statusCode).toBe(200);
      expect(res.json<StudentMonth>()).toMatchObject({
        month: prev,
        held: 1,
        attended: 0,
        current: null,
        lessons: [{ light: 'absent', date: addDays(first, -1) }],
      });
    }
  });

  it('forbidden: begona bola (ota-ona, oʻquvchi, biriktirilmagan ustoz) — 404; tokensiz — 401; notoʻgʻri oy — 400', async () => {
    for (const token of [tok.parent, tok.student, tokens.get('teacher')!])
      expect((await get(`attendance/students/${s.foreign}/month`, token)).statusCode).toBe(404);
    expect((await get(`attendance/students/${s.own}/month`, tok.stranger)).statusCode).toBe(404);
    expect((await get(`attendance/students/${s.own}/month`)).statusCode).toBe(401);
    const bad = await get(`attendance/students/${s.own}/month?month=2026-13`, tok.parent);
    expect(bad.statusCode).toBe(400);
  });
});
