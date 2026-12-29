import {
  DEFAULT_BRANCH_ID,
  type AttentionResponse,
  type JournalResponse,
  type OverviewResponse,
  type RoleCode,
  type StudentResultsResponse,
  type TestResultsResponse,
} from '@lg/contracts';
import {
  attendance,
  closeDb,
  createDb,
  type Database,
  grades,
  guardians,
  lessons,
  notifications,
  seed,
  teacherComments,
  testResults,
  tests,
  users,
} from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { and, eq } from 'drizzle-orm';
import ExcelJS from 'exceljs';
import { writeFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

const today = formatDateToYmd(new Date());
const from = addDays(today, -20);
const q = `from=${from}&to=${today}`;
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let teacherToken: string;
let otherTeacherToken: string;
let parentToken: string;
let teacherId: string;
let groupId: string;
let s1: string;
let s2: string;
let foreign: string;
let testId: string;
let draftId: string;

const get = (url: string, token: string) =>
  t.app.inject({
    method: 'GET',
    url: `/api/results/${url}`,
    headers: { authorization: `Bearer ${token}` },
  });

async function setup(admin: string, teacherId: string) {
  const post = async <T>(url: string, payload: object) =>
    (
      await t.app.inject({
        method: 'POST',
        url: `/api/${url}`,
        payload,
        headers: { authorization: `Bearer ${admin}` },
      })
    ).json<T>();
  const course = await post<{ id: string }>('courses', {
    name: 'Ingliz tili',
    defaultMonthlyPrice: '500000',
    lessonDurationMin: 90,
  });
  const room = await post<{ id: string }>('rooms', { name: 'Natija xonasi', capacity: 20 });
  const group = await post<{ id: string }>('groups', {
    courseId: course.id,
    roomId: room.id,
    name: 'RES-B1',
    maxStudents: 20,
    startDate: addDays(today, -60),
    monthlyPrice: '500000',
    gradingConfig: { scale: '0_5', kinds: ['homework', 'activity'] },
    teachers: [{ teacherId, role: 'main' }],
  });
  const student = (fullName: string, phone: string) =>
    post<{ id: string; guardians: { guardianId: string }[] }>('students', {
      fullName,
      guardians: [{ fullName: `Ona ${phone.slice(-3)}`, phone, relation: 'mother' }],
    });
  const a = await student('Aziza Karimova', '+998901110001');
  const b = await student('Bekzod Oʻrinov', '+998901110002');
  const f = await student('Begona Bola', '+998901110009');
  for (const id of [a.id, b.id])
    await post('enrollments', { studentId: id, groupId: group.id, startDate: addDays(today, -60) });
  return { group: group.id, room: room.id, a, b, f };
}

async function marks(teacherId: string, roomId: string) {
  const ls = await db
    .insert(lessons)
    .values(
      [-10, -5, -2, -1].map((d, i) => ({
        groupId,
        date: addDays(today, d),
        startTime: '10:00',
        endTime: '11:30',
        roomId,
        teacherId,
        status: i === 3 ? ('cancelled' as const) : ('done' as const),
        ...(i === 3
          ? { cancelSource: 'manual' as const, cancelledAt: new Date(), cancelReason: 'Kasal' }
          : {}),
        topic: i === 0 ? 'Present Simple' : null,
      })),
    )
    .returning({ id: lessons.id });
  const [l1, l2, l3] = ls.map((l) => l.id) as [string, string, string];
  const at = (lessonId: string, studentId: string, status: 'present' | 'absent' | 'late') => ({
    lessonId,
    studentId,
    status,
    lateMinutes: status === 'late' ? 10 : null,
    markedBy: teacherId,
  });
  await db
    .insert(attendance)
    .values([
      at(l1, s1, 'present'),
      at(l2, s1, 'late'),
      at(l3, s1, 'present'),
      at(l1, s2, 'absent'),
      at(l2, s2, 'absent'),
      at(l3, s2, 'present'),
    ]);
  const g = (
    lessonId: string,
    studentId: string,
    kind: 'homework' | 'activity',
    value: number,
  ) => ({
    lessonId,
    studentId,
    kind,
    value,
    createdBy: teacherId,
  });
  await db
    .insert(grades)
    .values([
      g(l1, s1, 'homework', 5),
      g(l2, s1, 'homework', 4),
      g(l3, s1, 'activity', 5),
      g(l3, s2, 'homework', 3),
    ]);
  const mk = (title: string, status: 'published' | 'draft') => ({
    branchId: DEFAULT_BRANCH_ID,
    groupId,
    title,
    date: addDays(today, -3),
    maxScore: 50,
    status,
    createdBy: teacherId,
  });
  const [pub, draft] = await db
    .insert(tests)
    .values([mk('Unit 1', 'published'), mk('Qoralama', 'draft')])
    .returning({ id: tests.id });
  testId = pub!.id;
  draftId = draft!.id;
  await db.insert(testResults).values([
    { testId, studentId: s1, score: 45 },
    { testId: draftId, studentId: s1, score: 10 },
  ]);
  await db.insert(teacherComments).values([
    { studentId: s1, groupId, text: 'Juda faol', visibility: 'guardian', createdBy: teacherId },
    { studentId: s1, groupId, text: 'Ichki izoh', visibility: 'internal', createdBy: teacherId },
  ]);
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  teacherId = await createUserWithRole(db, 'teacher');
  teacherToken = await tokenFor(t, db, teacherId, 'teacher');
  otherTeacherToken = await tokenFor(t, db, await createUserWithRole(db, 'teacher'), 'teacher');
  const r = await setup(tokens.get('admin')!, teacherId);
  groupId = r.group;
  s1 = r.a.id;
  s2 = r.b.id;
  foreign = r.f.id;
  const parentId = await createUserWithRole(db, 'guardian', '+998901110001');
  await db
    .update(guardians)
    .set({ userId: parentId })
    .where(eq(guardians.id, r.a.guardians[0]!.guardianId));
  parentToken = await tokenFor(t, db, parentId, 'guardian');
  await marks(teacherId, r.room);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-211 natijalar: ruxsat va scope', () => {
  it('ota-ona va oʻquvchi guruh hisobotlarini ololmaydi (403)', async () => {
    for (const role of ['guardian', 'student'] as const)
      for (const url of [
        `journal?groupId=${groupId}&${q}`,
        `overview?${q}`,
        `attention?${q}`,
        `test?testId=${testId}`,
      ])
        expect((await get(url, tokens.get(role)!)).statusCode, `${role} ${url}`).toBe(403);
  });

  it('begona ustoz: jurnal, test, oʻquvchi — 404; umumiyda guruh yoʻq', async () => {
    expect((await get(`journal?groupId=${groupId}&${q}`, otherTeacherToken)).statusCode).toBe(404);
    expect((await get(`test?testId=${testId}`, otherTeacherToken)).statusCode).toBe(404);
    expect((await get(`student?studentId=${s1}&${q}`, otherTeacherToken)).statusCode).toBe(404);
    const o = (await get(`overview?${q}`, otherTeacherToken)).json<OverviewResponse>();
    expect(o.rows).toEqual([]);
  });

  it('ota-ona begona bolani koʻrmaydi (404)', async () => {
    expect((await get(`student?studentId=${foreign}&${q}`, parentToken)).statusCode).toBe(404);
  });

  it('qoralama test — 404; notoʻgʻri davr — 400', async () => {
    expect((await get(`test?testId=${draftId}`, tokens.get('admin')!)).statusCode).toBe(404);
    const bad = `journal?groupId=${groupId}&from=${today}&to=${from}`;
    expect((await get(bad, tokens.get('admin')!)).statusCode).toBe(400);
  });
});

describe('T-211 natijalar: maʼlumot', () => {
  it('jurnal: bekor qilingan dars yoʻq, xulosa va qoralama test chiqmaydi', async () => {
    const res = await get(`journal?groupId=${groupId}&${q}`, teacherToken);
    expect(res.statusCode).toBe(200);
    const j = res.json<JournalResponse>();
    expect(j.lessons).toHaveLength(3);
    expect(j.lessons[0]!.topic).toBe('Present Simple');
    expect(j.tests.map((x) => x.title)).toEqual(['Unit 1']);
    const [a, b] = j.students;
    expect(a!.fullName).toBe('Aziza Karimova');
    expect(a!.summary).toMatchObject({ present: 2, late: 1, attendancePct: 100 });
    expect(a!.summary.homework).toEqual({ avg: 4.5, pct: 90, count: 2, missing: 1 });
    expect(a!.scores).toEqual([45]);
    expect(b!.summary).toMatchObject({ absent: 2, attendancePct: 33.3 });
    expect(b!.summary.homework.missing).toBe(2);
    expect(j.group).toMatchObject({ name: 'RES-B1', courseName: 'Ingliz tili', scale: '0_5' });
  });

  it('umumiy va eʼtibor: ustoz oʻz guruhini koʻradi', async () => {
    const o = (await get(`overview?${q}&by=teacher`, teacherToken)).json<OverviewResponse>();
    expect(o.rows).toHaveLength(1);
    expect(o.rows[0]).toMatchObject({ groups: 1, students: 2, lessons: 3, attention: 1 });
    const a = (await get(`attention?${q}`, teacherToken)).json<AttentionResponse>();
    expect(a.rows.map((r) => [r.fullName, r.reasons])).toEqual([
      ['Bekzod Oʻrinov', ['attendance', 'homework']],
    ]);
  });

  it('test: oʻrin, yozmaganlar', async () => {
    const r = (
      await get(`test?testId=${testId}`, tokens.get('director')!)
    ).json<TestResultsResponse>();
    expect(r.rows).toMatchObject([{ rank: 1, fullName: 'Aziza Karimova', pct: 90 }]);
    expect(r.missing.map((x) => x.fullName)).toEqual(['Bekzod Oʻrinov']);
  });

  it('ota-ona: oʻz farzandi, ichki izoh yashirin; ustoz ichki izohni koʻradi', async () => {
    const p = (
      await get(`student?studentId=${s1}&${q}`, parentToken)
    ).json<StudentResultsResponse>();
    expect(p.groups).toHaveLength(1);
    expect(p.groups[0]!.comments.map((c) => c.text)).toEqual(['Juda faol']);
    expect(p.groups[0]!.tests[0]).toMatchObject({ score: 45, rank: null }); // mijoz talabi: ota-onaga reyting yoʻq
    expect(p.overall.attendancePct).toBe(100);
    const s = (
      await get(`student?studentId=${s1}&${q}`, teacherToken)
    ).json<StudentResultsResponse>();
    expect(s.groups[0]!.comments).toHaveLength(2);
    expect(s.groups[0]!.tests[0]).toMatchObject({ score: 45, rank: 1 }); // ustoz reytingni koʻradi
  });
});

describe('T-212 natijalar fayllari', () => {
  const file = (token: string, format: 'pdf' | 'excel', request: object) =>
    t.app.inject({
      method: 'POST',
      url: '/api/results/file',
      payload: { format, request },
      headers: { authorization: `Bearer ${token}` },
    });
  const period = { from, to: today };
  const requests = () => [
    { report: 'journal', query: { ...period, groupId } },
    { report: 'student', query: { ...period, studentId: s1 } },
    { report: 'overview', query: { ...period, by: 'course' } },
    { report: 'test', query: { testId } },
    { report: 'attention', query: period },
  ];

  it('har hisobot — PDF va Excel; nom, tur, mazmun', async () => {
    const dir = process.env['EXPORT_SAMPLE_DIR'];
    for (const request of requests())
      for (const format of ['pdf', 'excel'] as const) {
        const res = await file(tokens.get('admin')!, format, request);
        expect(res.statusCode, `${request.report} ${format}`).toBe(200);
        const ext = format === 'pdf' ? '.pdf' : '.xlsx';
        expect(res.headers['content-disposition']).toMatch(
          new RegExp(`${request.report === 'student' ? 'oquvchi' : ''}.*\\${ext}"$`),
        );
        const body = res.rawPayload;
        if (format === 'pdf') {
          const pdf = await PDFDocument.load(body);
          expect(pdf.getTitle()).toBeTruthy();
        } else {
          const wb = new ExcelJS.Workbook();
          await wb.xlsx.load(body as never);
          expect(wb.worksheets[0]!.name).toBe('Xulosa');
        }
        if (dir) await writeFile(`${dir}/${request.report}${ext}`, body);
      }
  });

  it('jurnal Excel: oʻquvchilar varagʻi va jurnal belgilari', async () => {
    const res = await file(teacherToken, 'excel', requests()[0]!);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.rawPayload as never);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      'Xulosa',
      'Oʻquvchilar',
      'Jurnal',
      'Testlar',
      'Darslar',
    ]);
    const journal = wb.getWorksheet('Jurnal')!;
    expect(journal.getCell(5, 2).value).toBe('Aziza Karimova');
    expect(journal.getCell(5, 3).value).toBe('✓ 5');
    expect(journal.getCell(6, 3).value).toBe('✗');
  });

  it('T-238: kunlik jurnal — faqat shu kun darsi, nomda va ichida bitta sana', async () => {
    const day = addDays(today, -5);
    const res = await file(teacherToken, 'excel', {
      report: 'journal',
      query: { groupId, from: day, to: day },
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-disposition']).toContain(`-${day}.xlsx"`);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.rawPayload as never);
    const journal = wb.getWorksheet('Jurnal')!;
    expect(journal.getCell(5, 3).value).toBe('K 4');
    expect(journal.getCell(6, 3).value).toBe('✗');
    // №, oʻquvchi, bitta dars, davomat — boshqa kun ustuni yoʻq.
    expect(journal.getRow(5).cellCount).toBe(4);
    const text = JSON.stringify(wb.getWorksheet('Xulosa')!.getSheetValues());
    expect(text).toContain('Sana: ');
    expect(text).not.toContain('Davr: ');
  });

  it('T-238: dars boʻlmagan kun — boʻsh, lekin fayl yasaladi', async () => {
    for (const report of ['journal', 'overview'] as const) {
      const period = { from: today, to: today };
      const request =
        report === 'journal'
          ? { report, query: { ...period, groupId } }
          : { report, query: { ...period, by: 'group' } };
      for (const format of ['pdf', 'excel'] as const) {
        const res = await file(tokens.get('admin')!, format, request);
        expect(res.statusCode, `${report} ${format}`).toBe(200);
      }
    }
  });

  it('ruxsat faylda ham: ota-ona guruh jurnalini ololmaydi, begona ustoz — 404', async () => {
    expect((await file(parentToken, 'pdf', requests()[0]!)).statusCode).toBe(403);
    expect((await file(parentToken, 'pdf', requests()[2]!)).statusCode).toBe(403);
    expect((await file(parentToken, 'pdf', requests()[1]!)).statusCode).toBe(200);
    expect((await file(otherTeacherToken, 'excel', requests()[0]!)).statusCode).toBe(404);
  });

  it('T-546 (Q-42): ota-ona yuklagan faylda «Oʻrin» ustuni yoʻq, ustoznikida bor', async () => {
    const sheets = async (token: string) => {
      const res = await file(token, 'excel', requests()[1]!);
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(res.rawPayload as never);
      return JSON.stringify(wb.worksheets.map((w) => w.getSheetValues()));
    };
    expect(await sheets(teacherToken)).toContain('"Oʻrin"');
    expect(await sheets(parentToken)).not.toMatch(/[Oo]ʻrin|[Oo]ʻrni|[Rr]eyting/u);
  });
});

describe('T-213 yuklab olish va bot kartochkasi', () => {
  const post = (url: string, token: string, payload: object) =>
    t.app.inject({
      method: 'POST',
      url: `/api/results/${url}`,
      payload,
      headers: { authorization: `Bearer ${token}` },
    });
  const journal = () => ({ report: 'journal', query: { from, to: today, groupId } });

  it('havola → Telegram yuklab oladi: sarlavhalar, mazmun; notoʻgʻri token — 404', async () => {
    const res = await post('link', teacherToken, { format: 'pdf', request: journal() });
    expect(res.statusCode).toBe(200);
    const link = res.json<{ url: string; fileName: string }>();
    expect(link.fileName).toMatch(/^jurnal-res-b1-.*\.pdf$/);
    const path = new URL(link.url).pathname;
    expect(path).toMatch(/^\/api\/downloads\/[A-Za-z0-9_-]{32}$/);
    const dl = await t.app.inject({
      method: 'GET',
      url: path,
      headers: { origin: 'https://web.telegram.org' },
    });
    expect(dl.statusCode).toBe(200);
    expect(dl.headers['content-type']).toBe('application/pdf');
    expect(dl.headers['content-disposition']).toContain(`attachment; filename="${link.fileName}"`);
    expect(dl.headers['access-control-allow-origin']).toBe('https://web.telegram.org');
    expect(dl.headers['cache-control']).toBe('private, no-store');
    expect(dl.rawPayload.subarray(0, 4).toString()).toBe('%PDF');
    const bad = await t.app.inject({ method: 'GET', url: `/api/downloads/${'A'.repeat(32)}` });
    expect(bad.statusCode).toBe(404);
    expect((await t.app.inject({ method: 'GET', url: '/api/downloads/qisqa' })).statusCode).toBe(
      404,
    );
  });

  it('havola ham scope bilan: begona ustoz — 404, ota-ona guruh jurnali — 403', async () => {
    expect(
      (await post('link', otherTeacherToken, { format: 'excel', request: journal() })).statusCode,
    ).toBe(404);
    expect(
      (await post('link', parentToken, { format: 'excel', request: journal() })).statusCode,
    ).toBe(403);
  });

  it('botga yuborish ham scope bilan: begona ustoz — 404, ota-ona guruh jurnali — 403', async () => {
    expect((await post('send', otherTeacherToken, { request: journal() })).statusCode).toBe(404);
    expect((await post('send', parentToken, { request: journal() })).statusCode).toBe(403);
  });

  it('botga: Telegram yoʻq — 409; bor — bitta kartochka (PDF + Excel), takror — already_sent', async () => {
    const res = await post('send', teacherToken, { request: journal() });
    expect(res.statusCode).toBe(409);
    await db.update(users).set({ telegramId: 880_021n }).where(eq(users.id, teacherId));
    const first = await post('send', teacherToken, { request: journal() });
    expect(first.statusCode).toBe(202);
    expect(first.json()).toEqual({ status: 'queued' });
    expect((await post('send', teacherToken, { request: journal() })).json()).toEqual({
      status: 'already_sent',
    });
    const rows = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, teacherId), eq(notifications.type, 'report_file')));
    expect(rows).toHaveLength(1);
    const payload = rows[0]!.payload as {
      rich: { blocks: { type: string }[] };
      files: { fileName: string }[];
    };
    expect(payload.files.map((f) => f.fileName.split('.').pop())).toEqual(['pdf', 'xlsx']);
    expect(payload.rich.blocks.map((b) => b.type)).toEqual([
      'heading',
      'paragraph',
      'table',
      'document',
      'document',
      'footer',
    ]);
  });
});
