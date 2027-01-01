import type { DayAttendance, GroupAttendance, LessonAttendance, RoleCode } from '@lg/contracts';
import {
  attendance,
  auditLogs,
  closeDb,
  createDb,
  type Database,
  enrollmentFreezes,
  enrollments,
  guardians,
  lessons,
  seed,
  groupTeachers,
} from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { addDays, type Clock, formatDateToYmd, tashkentInstant } from '@lg/domain';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { UnmarkedLessonsService } from './unmarked-lessons.service.js';

/** Sanalar real soatdan (Toshkent): qattiq sana ertasi kuni testni yiqitadi. */
const TODAY = formatDateToYmd(new Date());
const YESTERDAY = addDays(TODAY, -1);
const START = addDays(TODAY, -14);

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;

let teacherUserId: string;
let teacherToken: string;
let teacher2Token: string;
let parentUserId: string;
let parentToken: string;

let groupId: string;
let todayLessonId: string;
let pastLessonId: string;
let student1Id: string;
let student2Id: string;
let foreignStudentId: string;

const call = (method: 'GET' | 'POST', url: string, token: string, payload?: object) =>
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

  const adminToken = tokens.get('admin')!;

  teacherUserId = await createUserWithRole(db, 'teacher');
  teacherToken = await tokenFor(t, db, teacherUserId, 'teacher');

  const teacher2UserId = await createUserWithRole(db, 'teacher');
  teacher2Token = await tokenFor(t, db, teacher2UserId, 'teacher');

  // Kurs va xona
  const courseRes = await call('POST', 'courses', adminToken, {
    name: 'Ingliz tili IELTS',
    defaultMonthlyPrice: '700000',
    lessonDurationMin: 80,
  });
  const courseId = courseRes.json<{ id: string }>().id;

  const roomRes = await call('POST', 'rooms', adminToken, { name: 'Room 201', capacity: 20 });
  const roomId = roomRes.json<{ id: string }>().id;

  // Guruh
  const groupRes = await call('POST', 'groups', adminToken, {
    courseId,
    roomId,
    name: 'IELTS-A1',
    maxStudents: 15,
    startDate: START,
    monthlyPrice: '700000',
    teachers: [{ teacherId: teacherUserId, role: 'main' }],
  });
  groupId = groupRes.json<{ id: string }>().id;
  // BR-30 testlari oʻtgan oy darsida: ustoz oʻshanda ham shu guruhda edi (T-543)
  await db
    .update(groupTeachers)
    .set({ fromDate: addDays(TODAY, -70) })
    .where(eq(groupTeachers.groupId, groupId));

  // O'quvchilar
  const createStudent = async (fullName: string, phone: string) =>
    (
      await call('POST', 'students', adminToken, {
        fullName,
        guardians: [{ fullName: `Ota-ona ${phone.slice(-4)}`, phone, relation: 'father' }],
      })
    ).json<{ id: string; guardians: { guardianId: string }[] }>();

  const s1 = await createStudent('Temur Malik', '+998901234501');
  const s2 = await createStudent('Jaloliddin Manguberdi', '+998901234502');
  const sForeign = await createStudent('Begona Oʻquvchi', '+998901234509');

  student1Id = s1.id;
  student2Id = s2.id;
  foreignStudentId = sForeign.id;

  // Guruhga yozish (Enrollment)
  await call('POST', 'enrollments', adminToken, {
    studentId: student1Id,
    groupId,
    startDate: START,
  });
  await call('POST', 'enrollments', adminToken, {
    studentId: student2Id,
    groupId,
    startDate: START,
  });

  // Ota-ona foydalanuvchisi
  parentUserId = await createUserWithRole(db, 'guardian', '+998901234501');
  await db
    .update(guardians)
    .set({ userId: parentUserId })
    .where(eq(guardians.id, s1.guardians[0]!.guardianId));
  parentToken = await tokenFor(t, db, parentUserId, 'guardian');

  // Bugungi va kechagi dars
  const today = TODAY;
  const yesterday = YESTERDAY;

  const [lToday] = await db
    .insert(lessons)
    .values({
      groupId,
      date: today,
      startTime: '14:00',
      endTime: '15:20',
      roomId,
      teacherId: teacherUserId,
      status: 'scheduled',
    })
    .returning();
  todayLessonId = lToday!.id;

  const [lPast] = await db
    .insert(lessons)
    .values({
      groupId,
      date: yesterday,
      startTime: '14:00',
      endTime: '15:20',
      roomId,
      teacherId: teacherUserId,
      status: 'scheduled',
    })
    .returning();
  pastLessonId = lPast!.id;
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-111, T-112, T-113 Davomat tizimi (BR-29, BR-30, BR-31, BR-32)', () => {
  it('ustoz bugungi dars davomatini koʻra oladi (FR-ATT-1, BR-32)', async () => {
    const res = await call('GET', `attendance/lessons/${todayLessonId}`, teacherToken);
    expect(res.statusCode).toBe(200);
    const body = res.json<LessonAttendance>();
    expect(body.lessonId).toBe(todayLessonId);
    expect(body.canEdit).toBe(true);
    expect(body.expectedStudents.length).toBe(2);
    expect(body.expectedStudents.map((s) => s.id)).toContain(student1Id);
    expect(body.expectedStudents.map((s) => s.id)).toContain(student2Id);
    // 36-band: 1-oʻquvchining ota-onasi foydalanuvchiga ulangan (botda), 2-sining — yoʻq.
    const onBot = (id: string) => body.expectedStudents.find((s) => s.id === id)?.parentOnBot;
    expect([onBot(student1Id), onBot(student2Id)]).toEqual([true, false]);
  });

  it('ustoz bugungi darsga davomat belgilaydi (FR-ATT-2, BR-29)', async () => {
    const res = await call('POST', `attendance/lessons/${todayLessonId}`, teacherToken, {
      clientMutationId: 'offline-mut-001',
      items: [
        { studentId: student1Id, status: 'present' },
        { studentId: student2Id, status: 'late', lateMinutes: 20, note: 'Tirbandlik sababli' },
      ],
    });

    expect(res.statusCode).toBe(201);
    const body = res.json<LessonAttendance>();
    expect(body.records.length).toBe(2);

    const r2 = body.records.find((r) => r.studentId === student2Id);
    expect(r2?.status).toBe('late');
    expect(r2?.lateMinutes).toBe(20);

    const rows = await db.select().from(attendance).where(eq(attendance.lessonId, todayLessonId));
    expect(rows.length).toBe(2);
    expect(rows[0]?.clientMutationId).toBe('offline-mut-001');
  });

  it('BR-32 darsga yozilmagan begona oʻquvchiga davomat qoʻyish taqiqlanadi (400)', async () => {
    const res = await call('POST', `attendance/lessons/${todayLessonId}`, teacherToken, {
      items: [{ studentId: foreignStudentId, status: 'present' }],
    });
    expect(res.statusCode).toBe(400);
    expect(res.json<{ code: string }>().code).toBe('STUDENT_NOT_ENROLLED');
  });

  /** Oʻtgan dars, soat `days` kun keyin: muddat haqiqiy kunga (oy boshiga) bogʻliq boʻlmasin. */
  type Run = () => Promise<void>;
  const daysAfterLesson = async (date: string, days: number, run: Run, at = '20:00') => {
    const clock = t.app.get<Clock>(CLOCK_TOKEN);
    const now = tashkentInstant(addDays(date, days), at);
    const spies = [
      vi.spyOn(clock, 'now').mockImplementation(() => new Date(now)),
      vi.spyOn(clock, 'nowMs').mockImplementation(() => now.getTime()),
      vi.spyOn(clock, 'today').mockImplementation(() => formatDateToYmd(now)),
    ];
    try {
      await run();
    } finally {
      for (const s of spies) s.mockRestore();
    }
  };
  const lessonOn = async (date: string) => {
    const [l] = await db
      .insert(lessons)
      .values({ groupId, date, startTime: '07:00', endTime: '08:00', teacherId: teacherUserId })
      .returning();
    return l!.id;
  };
  /** Oʻtgan oyning 10-kuni: 3 kunlik muddat oy ichida. */
  const MID = `${addDays(`${TODAY.slice(0, 7)}-01`, -1).slice(0, 7)}-10`;

  it('BR-30 ustoz dars kunidan keyin 3 kun tuzata oladi (auditda), 4-kuni — 409', async () => {
    await db
      .update(enrollments)
      .set({ startDate: MID })
      .where(eq(enrollments.studentId, student1Id));
    const id = await lessonOn(MID);
    const mark = (status: string) =>
      call('POST', `attendance/lessons/${id}`, teacherToken, {
        items: [{ studentId: student1Id, status }],
      });
    await daysAfterLesson(MID, 0, async () => {
      expect((await mark('present')).statusCode).toBe(201);
    });
    await daysAfterLesson(MID, 3, async () => {
      const res = await mark('absent');
      expect(res.statusCode).toBe(201);
      expect(res.json<LessonAttendance>()).toMatchObject({
        canEdit: true,
        editUntil: addDays(MID, 3),
      });
    });
    const [log] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, id), eq(auditLogs.action, 'attendance.edit_past')));
    expect(log).toMatchObject({
      actorId: teacherUserId,
      before: { marks: { [student1Id]: 'present' } },
      after: { marks: { [student1Id]: 'absent' } },
    });
    await daysAfterLesson(MID, 4, async () => {
      const res = await mark('present');
      expect([res.statusCode, res.json<{ code: string }>().code]).toEqual([
        409,
        'ATTENDANCE_LOCKED_PAST',
      ]);
      const view = await call('GET', `attendance/lessons/${id}`, teacherToken);
      expect(view.json<LessonAttendance>().canEdit).toBe(false);
    });
  });

  it('BR-30, BR-2: oy yopilgach (keyingi oyning 1-sanasi) ustozga yopiq, xodimga ochiq', async () => {
    const last = addDays(`${TODAY.slice(0, 7)}-01`, -1);
    const id = await lessonOn(last);
    const body = { items: [{ studentId: student1Id, status: 'present' }] };
    const run = async () => {
      const teacher = await call('POST', `attendance/lessons/${id}`, teacherToken, body);
      expect(teacher.json<{ code: string }>().code).toBe('ATTENDANCE_LOCKED_PAST');
      const admin = await call('POST', `attendance/lessons/${id}`, tokens.get('admin')!, body);
      expect(admin.statusCode).toBe(201);
    };
    // 00:00 — oyning 1-sanasida ham soat kelajakka oʻtmaydi (token muddati tugamaydi).
    await daysAfterLesson(last, 1, run, '00:00');
  });

  it('BR-30 administrator va direktor oʻtgan kunni sababsiz tuzatadi; yozilgan sabab auditda', async () => {
    const reasons: unknown[] = [];
    for (const [role, extra] of [
      ['admin', {}],
      ['director', { changeReason: '' }],
      ['admin', { changeReason: 'Maʼlumotnoma olib keldi' }],
    ] as const) {
      const res = await call('POST', `attendance/lessons/${pastLessonId}`, tokens.get(role)!, {
        ...extra,
        items: [{ studentId: student1Id, status: 'excused', note: 'Kasallik sababli' }],
      });
      expect(res.statusCode).toBe(201);
      expect(res.json<LessonAttendance>().editUntil).toBeNull();
    }
    const logs = await db
      .select()
      .from(auditLogs)
      .where(
        and(eq(auditLogs.entityId, pastLessonId), eq(auditLogs.action, 'attendance.edit_past')),
      )
      .orderBy(auditLogs.at);
    for (const l of logs) reasons.push(l.after?.['changeReason']);
    expect(reasons).toEqual([null, null, 'Maʼlumotnoma olib keldi']);
  });

  it('BR-30 izoh yuborilmasa avvalgisi saqlanadi; hali boʻlmagan dars belgilanmaydi', async () => {
    const again = await call('POST', `attendance/lessons/${todayLessonId}`, teacherToken, {
      items: [{ studentId: student2Id, status: 'late', lateMinutes: 25 }],
    });
    const r2 = again.json<LessonAttendance>().records.find((r) => r.studentId === student2Id);
    expect([r2?.lateMinutes, r2?.note]).toEqual([25, 'Tirbandlik sababli']);
    const [future] = await db
      .insert(lessons)
      .values({ groupId, date: addDays(TODAY, 1), startTime: '14:00', endTime: '15:20' })
      .returning();
    const res = await call('POST', `attendance/lessons/${future!.id}`, tokens.get('admin')!, {
      changeReason: 'oldindan',
      items: [{ studentId: student1Id, status: 'present' }],
    });
    expect([res.statusCode, res.json<{ code: string }>().code]).toEqual([409, 'ATTENDANCE_FUTURE']);
    await db.delete(lessons).where(eq(lessons.id, future!.id));
  });

  it('BR-9 muzlatilgan oʻquvchi — sababli belgisi bilan chiqadi', async () => {
    const [e] = await db.select().from(enrollments).where(eq(enrollments.studentId, student1Id));
    const [f] = await db
      .insert(enrollmentFreezes)
      .values({
        enrollmentId: e!.id,
        fromDate: TODAY,
        toDate: addDays(TODAY, 14),
        reason: 'Kasalxona',
      })
      .returning();
    const res = await call('GET', `attendance/lessons/${todayLessonId}`, teacherToken);
    const s1 = res.json<LessonAttendance>().expectedStudents.find((s) => s.id === student1Id);
    expect(s1?.advanceAbsenceReason).toBe('Kasalxona');
    await db.delete(enrollmentFreezes).where(eq(enrollmentFreezes.id, f!.id));
  });

  it('FR-ATT-5 ustozsiz dars ham belgilanmaganlar roʻyxatida', async () => {
    const [l] = await db
      .insert(lessons)
      .values({ groupId, date: addDays(TODAY, -2), startTime: '09:00', endTime: '10:00' })
      .returning();
    const res = await call('GET', 'attendance/unmarked', tokens.get('admin')!);
    const ids = res.json<{ items: { lessonId: string }[] }>().items.map((i) => i.lessonId);
    expect(ids).toContain(l!.id);
    await db.delete(lessons).where(eq(lessons.id, l!.id));
  });

  it('boshqa guruh ustozi dars davomatini belgilay olmaydi (Scope himoyasi)', async () => {
    const res = await call('POST', `attendance/lessons/${todayLessonId}`, teacher2Token, {
      items: [{ studentId: student1Id, status: 'present' }],
    });
    expect([403, 404]).toContain(res.statusCode);
  });

  it('ota-ona oʻz farzandining davomat tarixini koʻra oladi', async () => {
    const res = await call('GET', `attendance/history?studentId=${student1Id}`, parentToken);
    expect(res.statusCode).toBe(200);
    const list = res.json<{ groupName: string }[]>();
    expect(list.length).toBeGreaterThanOrEqual(1);
    expect(list[0]?.groupName).toBe('IELTS-A1');
  });

  it('ota-ona begona oʻquvchining davomat tarixini koʻra olmaydi (IDOR himoyasi — 404)', async () => {
    const res = await call('GET', `attendance/history?studentId=${foreignStudentId}`, parentToken);
    expect(res.statusCode).toBe(404);
  });

  it('FR-ATT-5 Admin belgilanmagan darslar roʻyxatini koʻra oladi (W-12)', async () => {
    const adminToken = tokens.get('admin')!;
    const res = await call('GET', 'attendance/unmarked', adminToken);
    expect(res.statusCode).toBe(200);
    const body = res.json<{ items: { lessonId: string; groupName: string }[] }>();
    expect(Array.isArray(body.items)).toBe(true);

    const teacherRes = await call('GET', 'attendance/unmarked', teacherToken);
    expect(teacherRes.statusCode).toBe(403);
  });

  it('FR-ATT-5 Davomat eslatmalari yuborish servisi (AttendanceCron)', async () => {
    const service = t.app.get(UnmarkedLessonsService);
    const result = await service.sendAttendanceReminders();
    expect(result).toHaveProperty('teacherReminders');
    expect(result).toHaveProperty('adminReminders');
  });
});

describe('GET attendance/groups (W-12, T-112, FR-ATT-4)', () => {
  const url = () => `attendance/groups?groupId=${groupId}&from=${START}&to=${TODAY}`;

  it('darslar × oʻquvchilar va belgilar; ustoz — oʻz guruhi', async () => {
    await call('POST', `attendance/lessons/${todayLessonId}`, teacherToken, {
      items: [{ studentId: student1Id, status: 'present' }],
    });
    const res = await call('GET', url(), tokens.get('admin')!);
    expect(res.statusCode).toBe(200);
    const g = res.json<GroupAttendance>();
    // Oy boshida BR-30 testlarining oʻtgan oy darslari ham shu oraliqqa tushadi — ular oldinroq.
    expect(g.lessons.map((l) => l.id).slice(-2)).toEqual([pastLessonId, todayLessonId]);
    expect(g.students.map((s) => s.id).sort()).toEqual([student1Id, student2Id].sort());
    expect(g.marks).toContainEqual({
      lessonId: todayLessonId,
      studentId: student1Id,
      status: 'present',
    });
    expect((await call('GET', url(), teacherToken)).statusCode).toBe(200);
  });

  it('forbidden: begona ustoz — 404 (guruh yashirin), ota-ona — 403; 62+ kun — 400', async () => {
    expect((await call('GET', url(), teacher2Token)).statusCode).toBe(404);
    expect((await call('GET', url(), parentToken)).statusCode).toBe(403);
    const wide = `attendance/groups?groupId=${groupId}&from=${addDays(TODAY, -100)}&to=${TODAY}`;
    expect((await call('GET', wide, tokens.get('admin')!)).statusCode).toBe(400);
  });
});

describe('GET attendance/day (MS-13, T-137, FR-ATT-5)', () => {
  it('kun darslari: kutilgan, belgilangan, kelgan; kelmaganlar roʻyxati', async () => {
    await call('POST', `attendance/lessons/${todayLessonId}`, teacherToken, {
      items: [
        { studentId: student1Id, status: 'present' },
        { studentId: student2Id, status: 'absent' },
      ],
    });
    const res = await call('GET', `attendance/day?date=${TODAY}`, tokens.get('admin')!);
    expect(res.statusCode).toBe(200);
    const d = res.json<DayAttendance>();
    expect(d.lessons.find((l) => l.lessonId === todayLessonId)).toMatchObject({
      startTime: '14:00',
      expected: 2,
      marked: 2,
      came: 1,
      cancelled: false,
    });
    expect(d.absentees).toEqual([
      expect.objectContaining({ studentId: student2Id, status: 'absent', groupName: 'IELTS-A1' }),
    ]);
  });

  it('forbidden: ustoz va ota-ona — 403', async () => {
    for (const token of [teacherToken, parentToken])
      expect((await call('GET', `attendance/day?date=${TODAY}`, token)).statusCode).toBe(403);
  });
});

describe('Roʻyxat teglari: joriy oy davomati (month-summary)', () => {
  const url = (ids: string[]) => `attendance/month-summary?ids=${ids.join(',')}`;
  type Item = { studentId: string; present: number; absent: number; late: number; excused: number };

  it('admin — tarix bilan mos sonlar; ustoz — oʻz guruhidagilar; ota-ona — oʻz farzandi', async () => {
    const ids = [student1Id, student2Id, foreignStudentId];
    const res = await call('GET', url(ids), tokens.get('admin')!);
    expect(res.statusCode).toBe(200);
    const items = res.json<{ items: Item[] }>().items;
    expect(items.map((i) => i.studentId)).toEqual(ids);
    const from = `${TODAY.slice(0, 7)}-01`;
    const hist = await call(
      'GET',
      `attendance/history?studentId=${student1Id}&from=${from}&to=${TODAY}`,
      tokens.get('admin')!,
    );
    const s1 = items[0]!;
    expect(s1.present + s1.absent + s1.late + s1.excused).toBe(hist.json<unknown[]>().length);

    const mine = await call('GET', url(ids), teacherToken);
    expect(mine.json<{ items: Item[] }>().items.map((i) => i.studentId)).toEqual([
      student1Id,
      student2Id,
    ]);
    const other = await call('GET', url(ids), teacher2Token);
    expect(other.json<{ items: Item[] }>().items).toEqual([]);
    const own = await call('GET', url(ids), parentToken);
    expect(own.json<{ items: Item[] }>().items.map((i) => i.studentId)).toEqual([student1Id]);
  });

  it('forbidden: tokensiz — 401; notoʻgʻri id — 400', async () => {
    const res = await t.app.inject({ method: 'GET', url: `/api/${url([student1Id])}` });
    expect(res.statusCode).toBe(401);
    expect((await call('GET', url(['x']), tokens.get('admin')!)).statusCode).toBe(400);
  });
});
