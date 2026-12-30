import type {
  RoleCode,
  StudentTeacherCodes,
  TeacherCodeSuggestion,
  TeacherCodeTakenDetails,
} from '@lg/contracts';
import { closeDb, createDb, type Database, enrollments, seed, teacherStudentCodes } from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SYSTEM_ACTOR } from '../../../common/audit/audit.service.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../../test/test-app.js';
import { TeacherCodeAssigner } from './teacher-code-assigner.service.js';
import { TeacherCodeKeeper } from './teacher-code-keeper.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let admin: string;
let aId: string;
let bId: string;
let teacherA: string;
let teacherB: string;
let groupA: string;
let groupB: string;
let courseId: string;
const DAY = '2026-11-01';

const call = (method: 'GET' | 'POST' | 'PUT', url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });

async function makeGroup(name: string, teacherId: string | null): Promise<string> {
  const res = await call('POST', 'groups', admin, {
    courseId,
    name,
    maxStudents: 60,
    startDate: DAY,
    monthlyPrice: '500000',
    teachers: teacherId ? [{ teacherId, role: 'main' }] : [],
  });
  return res.json<{ id: string }>().id;
}

const add = (fullName: string, enrollment?: object) =>
  call('POST', 'students', admin, { fullName, ...(enrollment && { enrollment }) });

const enroll = (studentId: string, groupId: string, extra: object = {}) =>
  call('POST', 'enrollments', admin, { studentId, groupId, startDate: DAY, ...extra });

async function codeOf(teacherId: string, studentId: string): Promise<number | null> {
  const [row] = await db
    .select()
    .from(teacherStudentCodes)
    .where(
      and(
        eq(teacherStudentCodes.teacherId, teacherId),
        eq(teacherStudentCodes.studentId, studentId),
      ),
    );
  return row?.code ?? null;
}

const idOf = (r: Awaited<ReturnType<typeof add>>) => r.json<{ id: string }>().id;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  admin = tokens.get('admin')!;
  aId = await createUserWithRole(db, 'teacher');
  bId = await createUserWithRole(db, 'teacher');
  teacherA = await tokenFor(t, db, aId, 'teacher');
  teacherB = await tokenFor(t, db, bId, 'teacher');
  courseId = (
    await call('POST', 'courses', admin, {
      name: 'Matematika',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    })
  ).json<{ id: string }>().id;
  groupA = await makeGroup('AUTO-A', aId);
  groupB = await makeGroup('AUTO-B', bId);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('Titul kodi avtomatik (T-554, Q-146)', () => {
  it('forma: guruh ustozi va boʻsh kod; tegilmasa shu kod saqlanadi', async () => {
    const first = idOf(
      await add('Birinchi Bola', { groupId: groupA, startDate: DAY, teacherCode: 104 }),
    );
    expect(await codeOf(aId, first)).toBe(104);
    const s = (
      await call('GET', `teacher-codes/suggestion?groupId=${groupA}`, admin)
    ).json<TeacherCodeSuggestion>();
    expect(s).toMatchObject({ teacher: { id: aId }, current: null, suggested: 105, takenBy: null });
    const second = idOf(await add('Ikkinchi Bola', { groupId: groupA, startDate: DAY }));
    expect(await codeOf(aId, second)).toBe(105);
  });

  it('band kod: 409, kimniki va boʻsh kod; oʻquvchi ham yaratilmaydi', async () => {
    const res = await add('Band Kodli', { groupId: groupA, startDate: DAY, teacherCode: 104 });
    expect(res.statusCode).toBe(409);
    const body = res.json<{ code: string; details: TeacherCodeTakenDetails }>();
    expect(body.code).toBe('STUDENT_CODE_TAKEN');
    expect(body.details).toEqual({ code: 104, takenBy: 'Birinchi Bola', suggested: 106 });
    const found = await call('GET', `students?q=${encodeURIComponent('Band Kodli')}`, admin);
    expect(found.json<{ items: unknown[] }>().items).toEqual([]);
    const q = `teacher-codes/suggestion?groupId=${groupA}&code=104`;
    expect((await call('GET', q, admin)).json<TeacherCodeSuggestion>().takenBy).toBe(
      'Birinchi Bola',
    );
  });

  it('20 kishi bir vaqtda qoʻshilsa — hammasi qoʻshiladi, kodlar takrorlanmaydi', async () => {
    const all = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        add(`Parallel Bola ${i}`, { groupId: groupA, startDate: DAY }),
      ),
    );
    expect(all.map((r) => r.statusCode)).toEqual(all.map(() => 201));
    const codes = await Promise.all(all.map((r) => codeOf(aId, idOf(r))));
    expect(codes).not.toContain(null);
    expect(new Set(codes).size).toBe(20);
  });

  it('guruhsiz — kod yoʻq; guruhga qoʻshilganda beriladi; bor kod keyingi yozishda qoladi', async () => {
    const id = idOf(await add('Guruhsiz Bola'));
    expect(await codeOf(aId, id)).toBeNull();
    expect((await enroll(id, groupA)).statusCode).toBe(201);
    const code = await codeOf(aId, id);
    expect(code).not.toBeNull();
    const second = await makeGroup('AUTO-A2', aId);
    await enroll(id, second);
    expect(await codeOf(aId, id)).toBe(code);
    await enroll(id, groupB);
    expect(await codeOf(bId, id)).toBe(1);
    const q = `teacher-codes/suggestion?groupId=${groupA}&studentId=${id}&code=${code}`;
    const s = (await call('GET', q, admin)).json<TeacherCodeSuggestion>();
    expect(s).toMatchObject({ current: code, takenBy: null });
  });

  it('ustozsiz guruh: kod soʻralmaydi; ustoz qoʻyilgach hammaga beriladi, qayta yurgizsa oʻzgarmaydi', async () => {
    const g = await makeGroup('AUTO-USTOZSIZ', null);
    const s = (await call('GET', `teacher-codes/suggestion?groupId=${g}`, admin)).json();
    expect(s).toEqual({ teacher: null, current: null, suggested: null, takenBy: null });
    const ids = [idOf(await add('Ustozsiz Bir', { groupId: g, startDate: DAY }))];
    ids.push(idOf(await add('Ustozsiz Ikki', { groupId: g, startDate: DAY })));
    const assigned = await call('POST', `groups/${g}/teachers`, admin, {
      teacherId: bId,
      role: 'main',
      from: DAY,
    });
    expect(assigned.statusCode).toBeLessThan(300);
    const assigner = t.app.get(TeacherCodeAssigner);
    const ensure = () =>
      db.transaction((tx) =>
        assigner.ensureGroup(SYSTEM_ACTOR, tx, { groupId: g, teacherId: bId }),
      );
    expect(await ensure()).toBe(2);
    const before = await Promise.all(ids.map((id) => codeOf(bId, id)));
    expect(new Set(before).size).toBe(2);
    expect(await ensure()).toBe(0);
    expect(await Promise.all(ids.map((id) => codeOf(bId, id)))).toEqual(before);
  });

  it('oldin qoʻshilib kodsiz qolganlarga soatlik vazifa beradi, mavjud kodlar oʻzgarmaydi', async () => {
    const id = idOf(await add('Eski Kodsiz'));
    await db.insert(enrollments).values({ studentId: id, groupId: groupA, startDate: DAY });
    const before = await db.select().from(teacherStudentCodes);
    const keeper = t.app.get(TeacherCodeKeeper);
    expect(await keeper.ensureAll()).toBe(1);
    expect(await codeOf(aId, id)).not.toBeNull();
    const after = await db.select().from(teacherStudentCodes);
    for (const r of before) expect(after).toContainEqual(r);
    expect(await keeper.ensureAll()).toBe(0);
  });

  it('karta: koʻrinadi va oʻzgartiriladi; ustoz faqat oʻzinikini koʻradi', async () => {
    const id = idOf(await add('Karta Bola', { groupId: groupA, startDate: DAY }));
    await enroll(id, groupB);
    const list = (token: string) => call('GET', `students/${id}/teacher-codes`, token);
    expect((await list(admin)).json<StudentTeacherCodes>().items).toHaveLength(2);
    const own = (await list(teacherA)).json<StudentTeacherCodes>().items;
    expect(own.map((i) => i.teacherId)).toEqual([aId]);
    const url = `students/${id}/teacher-codes`;
    const ok = await call('PUT', url, admin, { teacherId: aId, code: 777 });
    expect(ok.statusCode).toBe(200);
    expect(await codeOf(aId, id)).toBe(777);
    const taken = await call('PUT', url, admin, { teacherId: aId, code: 104 });
    expect(taken.statusCode).toBe(409);
    expect(await codeOf(aId, id)).toBe(777);
  });

  it('forbidden: ustoz, oʻquvchi, ota-ona oʻzgartira olmaydi; begona ustoz koʻrmaydi', async () => {
    const id = idOf(await add('Ruxsat Bola', { groupId: groupA, startDate: DAY }));
    const url = `students/${id}/teacher-codes`;
    expect((await call('GET', url, teacherB)).statusCode).toBe(404);
    const body = { teacherId: aId, code: 888 };
    for (const token of [teacherA, tokens.get('guardian')!, tokens.get('student')!]) {
      expect((await call('PUT', url, token, body)).statusCode).toBe(403);
      const q = `teacher-codes/suggestion?groupId=${groupA}`;
      expect((await call('GET', q, token)).statusCode).toBe(403);
    }
    for (const role of ['guardian', 'student'] as const)
      expect((await call('GET', url, tokens.get(role)!)).statusCode).toBe(403);
    const other = await call('PUT', url, admin, { teacherId: bId, code: 888 });
    expect(other.statusCode).toBe(404);
  });
});
