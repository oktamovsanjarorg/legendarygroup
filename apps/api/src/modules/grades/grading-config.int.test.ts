import type { GroupDetail, RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, auditLogs, grades, lessons, seed } from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

const today = formatDateToYmd(new Date());
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let teacherToken: string;
let groupId: string;
let lessonId: string;
let studentId: string;

const call = (
  method: 'GET' | 'POST' | 'PUT' | 'PATCH',
  url: string,
  token: string,
  payload?: object,
) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });

const values = async () =>
  (await db.select().from(grades).where(eq(grades.lessonId, lessonId)))
    .map((g) => `${g.kind}:${g.value}`)
    .sort();

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const admin = tokens.get('admin')!;
  const teacherId = await createUserWithRole(db, 'teacher');
  teacherToken = await tokenFor(t, db, teacherId, 'teacher');
  const courseId = (
    await call('POST', 'courses', admin, {
      name: 'Ingliz tili',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 60,
    })
  ).json<{ id: string }>().id;
  groupId = (
    await call('POST', 'groups', admin, {
      courseId,
      roomId: null,
      name: 'ENG-1',
      maxStudents: 10,
      startDate: addDays(today, -10),
      monthlyPrice: '500000',
      gradingConfig: { scale: '0_5', kinds: ['homework', 'activity'] },
      teachers: [{ teacherId, role: 'main' }],
    })
  ).json<{ id: string }>().id;
  studentId = (
    await call('POST', 'students', admin, {
      fullName: 'Aziza Karimova',
      guardians: [{ fullName: 'Ona', phone: '+998901112233', relation: 'mother' }],
    })
  ).json<{ id: string }>().id;
  await call('POST', 'enrollments', admin, { studentId, groupId, startDate: addDays(today, -10) });
  const [l] = await db
    .insert(lessons)
    .values({
      groupId,
      date: today,
      startTime: '10:00',
      endTime: '11:00',
      teacherId,
      status: 'scheduled',
    })
    .returning();
  lessonId = l!.id;
  const r = await call('POST', `grades/lessons/${lessonId}`, teacherToken, {
    grades: [
      { studentId, kind: 'homework', value: 4 },
      { studentId, kind: 'activity', value: 5 },
    ],
  });
  expect(r.statusCode).toBe(201);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('PUT /grades/groups/:id/config (BR-33, BR-33a)', () => {
  it('forbidden: ustoz, ota-ona va oʻquvchi sozlamani oʻzgartira olmaydi', async () => {
    for (const token of [teacherToken, tokens.get('guardian')!, tokens.get('student')!]) {
      const r = await call('PUT', `grades/groups/${groupId}/config`, token, {
        scale: '0_100',
        kinds: ['homework'],
      });
      expect(r.statusCode).toBe(403);
    }
  });

  it('BR-33a: 0–5 → 0–100 — baholar ×20, audit grade.rescale', async () => {
    const r = await call('PUT', `grades/groups/${groupId}/config`, tokens.get('admin')!, {
      scale: '0_100',
      kinds: ['homework', 'activity'],
    });
    expect(r.statusCode).toBe(200);
    expect(r.json<GroupDetail>().gradingConfig.scale).toBe('0_100');
    expect(await values()).toEqual(['activity:100', 'homework:80']);
    const logs = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'grade.rescale'), eq(auditLogs.entityId, groupId)));
    expect(logs).toHaveLength(1);
  });

  it('BR-33a: qayta yuborish xavfsiz — shkala oʻzgarmasa baholarga tegilmaydi', async () => {
    const r = await call('PUT', `grades/groups/${groupId}/config`, tokens.get('director')!, {
      scale: '0_100',
      kinds: ['homework'],
    });
    expect(r.statusCode).toBe(200);
    expect(r.json<GroupDetail>().gradingConfig.kinds).toEqual(['homework']);
    expect(await values()).toEqual(['activity:100', 'homework:80']);
  });

  it('BR-33: 0–100 shkalada ustoz 87 qoʻyadi', async () => {
    const r = await call('POST', `grades/lessons/${lessonId}`, teacherToken, {
      grades: [{ studentId, kind: 'homework', value: 87 }],
    });
    expect(r.statusCode).toBe(201);
    expect(await values()).toEqual(['activity:100', 'homework:87']);
  });

  it('BR-33a: 0–100 → 0–5 — yaqin butun (87 → 4)', async () => {
    const r = await call('PUT', `grades/groups/${groupId}/config`, tokens.get('admin')!, {
      scale: '0_5',
      kinds: ['homework'],
    });
    expect(r.statusCode).toBe(200);
    expect(await values()).toEqual(['activity:5', 'homework:4']);
  });

  it('notoʻgʻri shkala — 400; PATCH /groups endi gradingConfig qabul qilmaydi', async () => {
    const bad = await call('PUT', `grades/groups/${groupId}/config`, tokens.get('admin')!, {
      scale: '0_10',
      kinds: [],
    });
    expect(bad.statusCode).toBe(400);
    await call('PATCH', `groups/${groupId}`, tokens.get('admin')!, {
      gradingConfig: { scale: '0_100', kinds: [] },
    });
    expect(await values()).toEqual(['activity:5', 'homework:4']);
  });
});
