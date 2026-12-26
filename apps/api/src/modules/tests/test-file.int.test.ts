import type { RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, files, seed, students } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { linkParentOnBot } from '../../test/parent-link.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let admin: string;
let teacher: string;
let otherTeacher: string;
let groupId: string;
const pupils: { id: string; token: string }[] = [];

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH';
const call = (method: Method, url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;

async function pupil(i: number): Promise<{ id: string; token: string }> {
  const studentId = idOf(
    await call('POST', 'students', admin, {
      fullName: `Fayl Oʻquvchi ${i}`,
      phone: `+9989312305${String(i).padStart(2, '0')}`,
    }),
  );
  await call('POST', 'enrollments', admin, { studentId, groupId, startDate: '2026-11-01' });
  const userId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId }).where(eq(students.id, studentId));
  await linkParentOnBot(db, studentId);
  return { id: studentId, token: await tokenFor(t, db, userId, 'student') };
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  const tokens: Map<RoleCode, string> = await tokensForAllRoles(t, db);
  admin = tokens.get('admin') ?? '';
  const teacherId = await createUserWithRole(db, 'teacher');
  teacher = await tokenFor(t, db, teacherId, 'teacher');
  otherTeacher = await tokenFor(t, db, await createUserWithRole(db, 'teacher'), 'teacher');
  const courseId = idOf(
    await call('POST', 'courses', admin, {
      name: 'Kimyo',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    }),
  );
  const roomId = idOf(await call('POST', 'rooms', admin, { name: 'Xona 9', capacity: 20 }));
  groupId = idOf(
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'CHEM-FILE-01',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
  for (let i = 1; i <= 2; i++) pupils.push(await pupil(i));
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

async function fileOf(purpose: 'test_paper' | 'student_photo'): Promise<string> {
  const [f] = await db
    .insert(files)
    .values({
      s3Key: `t/${purpose}`,
      mime: 'application/pdf',
      size: 1,
      sha256: 'b'.repeat(64),
      purpose,
    })
    .returning();
  return f!.id;
}

describe('T-275 test savollari fayli', () => {
  it('faqat test_paper biriktiriladi; oʻquvchi — urinishni boshlagach', async () => {
    const id = idOf(
      await call('POST', 'tests/online', teacher, {
        groupId,
        title: 'Faylli',
        date: '2026-12-13',
        questionCount: 3,
      }),
    );
    const photo = await fileOf('student_photo');
    const bad = await call('PATCH', `tests/${id}/online`, teacher, { fileId: photo });
    expect(bad.statusCode).toBe(400);
    expect(bad.json<{ code: string }>().code).toBe('FILE_INVALID');
    const paper = await fileOf('test_paper');
    expect(
      (await call('PATCH', `tests/${id}/online`, otherTeacher, { fileId: paper })).statusCode,
    ).toBe(404);
    expect((await call('PATCH', `tests/${id}/online`, teacher, { fileId: paper })).statusCode).toBe(
      200,
    );

    await call('PUT', `tests/${id}/key`, teacher, { text: 'abc' });
    expect((await call('POST', `tests/${id}/open`, teacher)).statusCode).toBe(201);
    const [p, other] = pupils;
    // Boshlamasdan — urinish yoʻq: 404 (savollar vaqt boshlanmasdan koʻrinmaydi)
    expect((await call('GET', `tests/${id}/attempt/file`, p!.token)).statusCode).toBe(404);
    await call('POST', `tests/${id}/attempt`, p!.token);
    const ok = await call('GET', `tests/${id}/attempt/file`, p!.token);
    expect(ok.statusCode).toBe(200);
    expect(ok.json<{ url: string }>().url).toContain('t/test_paper');
    expect((await call('GET', `tests/${id}/attempt/file`, other!.token)).statusCode).toBe(404);
  });
});
