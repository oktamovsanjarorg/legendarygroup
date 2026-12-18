import type {
  JournalResponse,
  OralCheckDetail,
  OralChecksResponse,
  RoleCode,
  StudentProgressResponse,
  StudentResultsResponse,
} from '@lg/contracts';
import { auditLogs, closeDb, createDb, type Database, guardians, seed } from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ParentDigestService } from '../reports/parent-digest.service.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

// BR-48 oynasi haqiqiy bugungi kunga nisbatan.
const today = formatDateToYmd(new Date());
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let teacherToken: string;
let otherTeacherToken: string;
let parentToken: string;
let groupId: string;
let s1: string;
let s2: string;
let outsider: string;

const call = (
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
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

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const admin = tokens.get('admin')!;
  const teacherId = await createUserWithRole(db, 'teacher');
  teacherToken = await tokenFor(t, db, teacherId, 'teacher');
  otherTeacherToken = await tokenFor(t, db, await createUserWithRole(db, 'teacher'), 'teacher');

  const course = await call('POST', 'courses', admin, {
    name: 'Ingliz tili',
    defaultMonthlyPrice: '500000',
    lessonDurationMin: 60,
  });
  const room = await call('POST', 'rooms', admin, { name: 'Xona 7', capacity: 15 });
  const group = await call('POST', 'groups', admin, {
    courseId: course.json<{ id: string }>().id,
    roomId: room.json<{ id: string }>().id,
    name: 'ENG-B1',
    maxStudents: 15,
    startDate: addDays(today, -30),
    monthlyPrice: '500000',
    teachers: [{ teacherId, role: 'main' }],
  });
  groupId = group.json<{ id: string }>().id;

  const student = async (fullName: string, phone: string) =>
    (
      await call('POST', 'students', admin, {
        fullName,
        guardians: [{ fullName: `Ota-ona ${phone.slice(-4)}`, phone, relation: 'mother' }],
      })
    ).json<{ id: string; guardians: { guardianId: string }[] }>();
  const a = await student('Aziza Karimova', '+998909870101');
  s1 = a.id;
  s2 = (await student('Bekzod Olimov', '+998909870102')).id;
  outsider = (await student('Begona Bola', '+998909870103')).id;
  for (const studentId of [s1, s2])
    await call('POST', 'enrollments', admin, {
      studentId,
      groupId,
      startDate: addDays(today, -30),
    });

  const parentId = await createUserWithRole(db, 'guardian', '+998909870101');
  await db
    .update(guardians)
    .set({ userId: parentId })
    .where(eq(guardians.id, a.guardians[0]!.guardianId));
  parentToken = await tokenFor(t, db, parentId, 'guardian');
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-319 Savol-javob (BR-48)', () => {
  let checkId: string;

  it("ustoz mavzu yozadi, o'tdi/o'tmadi belgilaydi; qatnashmagan — belgisiz", async () => {
    const roster = await call(
      'GET',
      `oral-checks/roster?groupId=${groupId}&date=${today}`,
      teacherToken,
    );
    expect(roster.statusCode).toBe(200);
    expect(roster.json<{ roster: { fullName: string }[] }>().roster.map((r) => r.fullName)).toEqual(
      ['Aziza Karimova', 'Bekzod Olimov'],
    );

    const res = await call('POST', 'oral-checks', teacherToken, {
      groupId,
      topic: 'Present Perfect',
      date: today,
      marks: [{ studentId: s1, passed: true, note: 'Juda yaxshi' }],
    });
    expect(res.statusCode).toBe(201);
    const body = res.json<OralCheckDetail>();
    checkId = body.id;
    expect(body).toMatchObject({ topic: 'Present Perfect', passed: 1, failed: 0, students: 2 });
    expect(body.editable).toBe(true);
    expect(body.roster.find((r) => r.studentId === s2)?.passed).toBeNull();

    const [audit] = await db.select().from(auditLogs).where(eq(auditLogs.entityId, checkId));
    expect(audit?.action).toBe('oral.write');
  });

  it('tahrirlash: belgilar toʻliq almashadi (qayta yuborish xavfsiz)', async () => {
    const payload = {
      topic: 'Present Perfect: savollar',
      date: today,
      marks: [
        { studentId: s1, passed: true },
        { studentId: s2, passed: false, note: 'Takrorlasin' },
      ],
    };
    for (let i = 0; i < 2; i++) {
      const res = await call('PUT', `oral-checks/${checkId}`, teacherToken, payload);
      expect(res.statusCode).toBe(200);
      expect(res.json<OralCheckDetail>()).toMatchObject({ passed: 1, failed: 1 });
    }
    const list = await call('GET', `oral-checks?groupId=${groupId}`, teacherToken);
    expect(list.json<OralChecksResponse>().items).toEqual([
      expect.objectContaining({
        id: checkId,
        topic: 'Present Perfect: savollar',
        passed: 1,
        failed: 1,
      }),
    ]);
  });

  it("natija o'quvchi progressi, jurnal va o'quvchi hisobotida ko'rinadi", async () => {
    const progress = await call('GET', `grades/students/${s1}/progress`, parentToken);
    expect(progress.statusCode).toBe(200);
    expect(progress.json<StudentProgressResponse>().oralResults).toEqual([
      expect.objectContaining({ topic: 'Present Perfect: savollar', passed: true, note: null }),
    ]);

    const period = `from=${addDays(today, -7)}&to=${today}`;
    const journal = await call('GET', `results/journal?groupId=${groupId}&${period}`, teacherToken);
    const j = journal.json<JournalResponse>();
    expect(j.totals).toMatchObject({ oralPassed: 1, oralTotal: 2 });
    expect(j.students.find((s) => s.id === s2)?.summary.oral).toEqual({ passed: 0, total: 1 });

    const report = await call('GET', `results/student?studentId=${s2}&${period}`, teacherToken);
    expect(report.json<StudentResultsResponse>().groups[0]?.orals).toEqual([
      { date: today, topic: 'Present Perfect: savollar', passed: false, note: 'Takrorlasin' },
    ]);
  });

  it('ota-onaga alohida xabar yoʻq — haftalik xulosada «savol-javob» soni', async () => {
    const weekly = await t.app.get(ParentDigestService).getDigestReport(s2, 'weekly');
    expect(weekly.oral).toEqual({ passed: 0, total: 1 });
  });

  it('BR-48: guruhda yoʻq oʻquvchi, kelajak sana va 3 kundan eski sana — rad', async () => {
    const base = { groupId, topic: 'X', date: today };
    const notEnrolled = await call('POST', 'oral-checks', teacherToken, {
      ...base,
      marks: [{ studentId: outsider, passed: true }],
    });
    expect(notEnrolled.statusCode).toBe(400);
    expect(notEnrolled.json<{ code: string }>().code).toBe('STUDENT_NOT_ENROLLED');

    const future = await call('POST', 'oral-checks', teacherToken, {
      ...base,
      date: addDays(today, 1),
    });
    expect(future.json<{ code: string }>().code).toBe('ORAL_DATE_IN_FUTURE');

    const old = await call('POST', 'oral-checks', teacherToken, {
      ...base,
      date: addDays(today, -4),
    });
    expect(old.statusCode).toBe(403);
    expect(old.json<{ code: string }>().code).toBe('ORAL_WINDOW_CLOSED');
    // Admin — eski sanaga ham kiritadi.
    const admin = await call('POST', 'oral-checks', tokens.get('admin')!, {
      ...base,
      date: addDays(today, -4),
    });
    expect(admin.statusCode).toBe(201);
  });

  it("forbidden: begona ustoz — 404, ota-ona va o'quvchi — 403", async () => {
    expect((await call('GET', `oral-checks/${checkId}`, otherTeacherToken)).statusCode).toBe(404);
    expect(
      (await call('GET', `oral-checks?groupId=${groupId}`, otherTeacherToken)).statusCode,
    ).toBe(404);
    const put = await call('PUT', `oral-checks/${checkId}`, otherTeacherToken, {
      topic: 'X',
      date: today,
      marks: [],
    });
    expect(put.statusCode).toBe(404);
    for (const role of ['guardian', 'student'] as const) {
      const token = tokens.get(role)!;
      expect((await call('GET', `oral-checks?groupId=${groupId}`, token)).statusCode).toBe(403);
      expect(
        (await call('POST', 'oral-checks', token, { groupId, topic: 'X', date: today })).statusCode,
      ).toBe(403);
      expect((await call('DELETE', `oral-checks/${checkId}`, token)).statusCode).toBe(403);
    }
  });

  it("o'chirish — audit bilan; natijalardan yo'qoladi", async () => {
    const del = await call('DELETE', `oral-checks/${checkId}`, teacherToken);
    expect(del.statusCode).toBe(200);
    expect((await call('GET', `oral-checks/${checkId}`, teacherToken)).statusCode).toBe(404);
    const audits = await db.select().from(auditLogs).where(eq(auditLogs.entityId, checkId));
    expect(audits.map((a) => a.action)).toContain('oral.delete');
  });
});
