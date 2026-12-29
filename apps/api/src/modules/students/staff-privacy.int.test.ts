import { randomBytes, randomUUID } from 'node:crypto';
import {
  absenceNotices,
  closeDb,
  createDb,
  type Database,
  files,
  groupTeachers,
  guardians,
  lessons,
  seed,
  studentGuardians,
  teacherComments,
} from '@lg/db';
import { DEFAULT_BRANCH_ID } from '@lg/contracts';
import { addDays, formatDateToYmd } from '@lg/domain';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

/** T-543 (02 §3, Q-63, Q-64): ustoz va oila faqat oʻziga tegishlisini koʻradi va oʻzgartiradi. */
const today = formatDateToYmd(new Date());
const PHONE = '+998905430001';
let t: TestApp;
let db: Database;
let studentId = '';
let otherStudentId = '';
let guardianId = '';
let parentUserId = '';
let otherParentUserId = '';
let teacher2Id = '';
const g = { a: '', b: '', c: '' };
const token = { admin: '', teacher1: '', teacher2: '', parent: '', student: '' };

type Who = keyof typeof token;
const call = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, who: Who, body?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    ...(body ? { payload: body } : {}),
    headers: { authorization: `Bearer ${token[who]}` },
  });
const idOf = async (url: string, body: object) => {
  const res = await call('POST', url, 'admin', body);
  expect(res.statusCode, res.body).toBeLessThan(300);
  return res.json<{ id: string }>().id;
};
const get = async (url: string, who: Who) => {
  const res = await call('GET', url, who);
  expect(res.statusCode, res.body).toBe(200);
  return res;
};
const lessonAt = async (groupId: string, date: string, teacherId: string, startTime = '08:00') => {
  const [l] = await db
    .insert(lessons)
    .values({ groupId, date, startTime, endTime: '10:00', teacherId, isSubstitute: true })
    .returning();
  return l!.id;
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  token.admin = await tokenFor(t, db, await createUserWithRole(db, 'admin'), 'admin');
  const teacher1Id = await createUserWithRole(db, 'teacher');
  teacher2Id = await createUserWithRole(db, 'teacher');
  token.teacher1 = await tokenFor(t, db, teacher1Id, 'teacher');
  token.teacher2 = await tokenFor(t, db, teacher2Id, 'teacher');
  const courseId = await idOf('courses', {
    name: 'T-543',
    defaultMonthlyPrice: '600000',
    lessonDurationMin: 60,
  });
  const group = (name: string, teacherId: string) =>
    idOf('groups', {
      courseId,
      name,
      maxStudents: 10,
      startDate: addDays(today, -60),
      teachers: [{ teacherId, role: 'main' }],
    });
  g.a = await group('A-543', teacher1Id);
  g.b = await group('B-543', teacher2Id);
  g.c = await group('C-543', teacher2Id);
  studentId = await idOf('students', { fullName: 'Ali Valiyev' });
  otherStudentId = await idOf('students', { fullName: 'Begona Bola' });
  for (const groupId of [g.a, g.b])
    await idOf('enrollments', { studentId, groupId, startDate: addDays(today, -30) });
  await idOf('enrollments', {
    studentId: otherStudentId,
    groupId: g.c,
    startDate: addDays(today, -30),
  });
  parentUserId = await createUserWithRole(db, 'guardian', PHONE);
  otherParentUserId = await createUserWithRole(db, 'guardian');
  token.parent = await tokenFor(t, db, parentUserId, 'guardian');
  const [row] = await db
    .insert(guardians)
    .values({ fullName: 'Vali Otasi', phone: PHONE, userId: parentUserId })
    .returning();
  guardianId = row!.id;
  await db.insert(studentGuardians).values({
    studentId,
    guardianId,
    relation: 'father',
    isPrimary: true,
    notify: true,
  });
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('Q-63: ota-ona telefoni ustozga koʻrinmaydi', () => {
  it('suhbatda', async () => {
    const sent = await call('POST', 'chat/me/messages', 'parent', { text: 'Salom' });
    expect(sent.statusCode, sent.body).toBe(200);
    const url = `chat/threads/${parentUserId}`;
    expect((await get(url, 'admin')).json()).toMatchObject({ person: { phone: PHONE } });
    expect((await get(url, 'teacher1')).json()).toMatchObject({ person: { phone: null } });
  });

  it('eʼlon oluvchilarida', async () => {
    const url = `announcements/preview?targetType=group&targetId=${g.a}`;
    expect((await get(url, 'admin')).body).toContain(PHONE);
    expect((await get(url, 'teacher1')).body).not.toContain(PHONE);
  });

  it('bogʻlanish uzilganda qolganlarniki', async () => {
    const [extra] = await db
      .insert(guardians)
      .values({ fullName: 'Ona', phone: '+998905430002' })
      .returning();
    await db.insert(studentGuardians).values({
      studentId,
      guardianId: extra!.id,
      relation: 'mother',
      isPrimary: false,
      notify: true,
    });
    const res = await call('DELETE', `students/${studentId}/guardians/${extra!.id}`, 'teacher1');
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toMatchObject([{ guardianId, phone: null }]);
  });
});

it('FR-RPT-2: qarz faqat hisobni koʻra oladiganga — ustozga yoʻq', async () => {
  const url = `reports/parent-digest/preview?studentId=${studentId}`;
  for (const who of ['admin', 'parent'] as const)
    expect((await get(url, who)).json()).toHaveProperty('paymentStatus.debtAmount');
  expect((await get(url, 'teacher1')).json()).toMatchObject({ paymentStatus: null });
  const pdf = await get(`reports/parent-digest/${studentId}/pdf`, 'teacher1');
  expect(pdf.headers['content-type']).toBe('application/pdf');
});

describe('Q-64: oʻrinbosar va ketgan ustoz — oʻtgan darsga kirmaydi', () => {
  it('davomat va baho: bugun ochiq, ertasiga 404', async () => {
    const past = await lessonAt(g.a, addDays(today, -1), teacher2Id);
    const now = await lessonAt(g.a, today, teacher2Id);
    for (const path of ['attendance', 'grades']) {
      expect((await call('GET', `${path}/lessons/${now}`, 'teacher2')).statusCode, path).toBe(200);
      expect((await call('GET', `${path}/lessons/${past}`, 'teacher2')).statusCode, path).toBe(404);
      // Guruhning oʻz ustoziga ochiq
      expect((await call('GET', `${path}/lessons/${past}`, 'teacher1')).statusCode, path).toBe(200);
    }
    const write = await call('POST', `grades/lessons/${past}`, 'teacher2', {
      grades: [{ studentId, kind: 'homework', value: 5 }],
      comments: [],
    });
    expect(write.statusCode).toBe(404);
  });
});

describe('BR-32: ustoz boshqa guruhdagi izoh va natijani koʻrmaydi', () => {
  it('ichki izoh — faqat oʻz guruhidagi', async () => {
    const at = { studentId, createdBy: teacher2Id, visibility: 'internal' as const };
    await db.insert(teacherComments).values([
      { ...at, groupId: g.a, text: 'A izohi' },
      { ...at, groupId: g.b, text: 'B izohi' },
    ]);
    const texts = async (who: Who) =>
      (await get(`grades/history?studentId=${studentId}`, who))
        .json<{ comments: { text: string }[] }>()
        .comments.map((c) => c.text)
        .sort();
    expect(await texts('admin')).toEqual(['A izohi', 'B izohi']);
    expect(await texts('teacher1')).toEqual(['A izohi']);
  });

  it('natijalar: soʻralgan guruh begona boʻlsa — 404; soʻralmasa — ustozning oʻz guruhi', async () => {
    const url = `grades/students/${studentId}/progress`;
    expect((await call('GET', `${url}?groupId=${g.b}`, 'teacher1')).statusCode).toBe(404);
    expect((await call('GET', `${url}?groupId=${g.c}`, 'parent')).statusCode).toBe(404);
    expect((await get(`${url}?groupId=${g.b}`, 'parent')).json()).toMatchObject({ groupId: g.b });
    expect((await get(url, 'teacher1')).json()).toMatchObject({ groupId: g.a });
    expect((await get(url, 'teacher2')).json()).toMatchObject({ groupId: g.b });
  });

  it('hali boshlanmagan guruh hozirgisini yashirmaydi', async () => {
    const id = await idOf('students', { fullName: 'Kelajak Testov' });
    await idOf('enrollments', { studentId: id, groupId: g.a, startDate: addDays(today, -10) });
    await idOf('enrollments', { studentId: id, groupId: g.b, startDate: addDays(today, 10) });
    const res = await get(`grades/students/${id}/progress`, 'admin');
    expect(res.json()).toMatchObject({ groupId: g.a });
  });
});

describe('FR-ATT-7: «kelolmayman» xabari holati', () => {
  it('ustoz — faqat oʻz oʻquvchisiniki; notoʻgʻri holat — 400', async () => {
    const [n] = await db
      .insert(absenceNotices)
      .values({
        branchId: DEFAULT_BRANCH_ID,
        studentId: otherStudentId,
        guardianUserId: otherParentUserId,
        date: today,
        reason: 'Kasal',
      })
      .returning();
    const url = `attendance/absence-notices/${n!.id}/status`;
    const body = { status: 'acknowledged' };
    expect((await call('PATCH', url, 'teacher1', body)).statusCode).toBe(404);
    expect((await call('PATCH', url, 'teacher2', { status: 'xato' })).statusCode).toBe(400);
    expect((await call('PATCH', url, 'teacher2', body)).statusCode).toBe(200);
  });
});

describe('BR-13: chek', () => {
  it('begona yoki boshqa maqsaddagi fayl biriktirilmaydi', async () => {
    const file = async (purpose: string, uploadedBy: string) => {
      const [f] = await db
        .insert(files)
        .values({
          s3Key: randomUUID(),
          mime: 'image/png',
          size: 10,
          sha256: randomBytes(32).toString('hex'),
          purpose,
          uploadedBy,
        })
        .returning();
      return f!.id;
    };
    const send = async (fileId: string) =>
      (
        await call('POST', 'billing/submissions', 'parent', {
          studentId,
          amountClaimed: '100000',
          fileId,
        })
      ).statusCode;
    expect(await send(await file('payment_receipt', otherParentUserId))).toBe(400);
    expect(await send(await file('student_photo', parentUserId))).toBe(400);
    expect(await send(await file('payment_receipt', parentUserId))).toBe(201);
  });
});

it('guruhdan ketgan ustoz oʻzi oʻtgan darsni ham ocholmaydi', async () => {
  const id = await lessonAt(g.c, addDays(today, -2), teacher2Id, '09:00');
  const path = `attendance/lessons/${id}`;
  expect((await call('GET', path, 'teacher2')).statusCode).toBe(200);
  await db
    .update(groupTeachers)
    .set({ toDate: addDays(today, -1) })
    .where(and(eq(groupTeachers.groupId, g.c), eq(groupTeachers.teacherId, teacher2Id)));
  expect((await call('GET', path, 'teacher2')).statusCode).toBe(404);
});
