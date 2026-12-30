import type { GroupLessonDays, RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, groupTeachers, lessons, seed } from '@lg/db';
import { addDays, type Clock, tashkentInstant } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let today: string;
let groupId: string;
let teacher: string;
let assistant: string;
let substitute: string;
let stranger: string;
const ids: Record<string, string> = {};

const call = (method: 'GET' | 'POST', url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const days = (token: string) => call('GET', `attendance/groups/${groupId}/days`, token);

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  const clock = t.app.get<Clock>(CLOCK_TOKEN);
  today = clock.today();
  // Bugun 12:00: ertalabki dars boshlangan, kechqurungisi — hali yoʻq.
  const noon = tashkentInstant(today, '12:00');
  vi.spyOn(clock, 'now').mockImplementation(() => new Date(noon));
  vi.spyOn(clock, 'nowMs').mockImplementation(() => noon.getTime());
  tokens = await tokensForAllRoles(t, db);

  const admin = tokens.get('admin')!;
  const users = await Promise.all([1, 2, 3, 4].map(() => createUserWithRole(db, 'teacher')));
  const [main = '', helper = '', stand = '', other = ''] = users;
  teacher = await tokenFor(t, db, main, 'teacher');
  assistant = await tokenFor(t, db, helper, 'teacher');
  substitute = await tokenFor(t, db, stand, 'teacher');
  stranger = await tokenFor(t, db, other, 'teacher');

  const id = async (url: string, body: object) => {
    const res = await call('POST', url, admin, body);
    expect(res.statusCode, res.body).toBe(201);
    return res.json<{ id: string }>().id;
  };
  const START = addDays(today, -20);
  const courseId = await id('courses', {
    name: 'Kimyo',
    defaultMonthlyPrice: '500000',
    lessonDurationMin: 90,
  });
  const roomId = await id('rooms', { name: 'Kimyo xonasi', capacity: 20 });
  groupId = await id('groups', {
    courseId,
    roomId,
    name: 'Kimyo (1-guruh)',
    maxStudents: 15,
    startDate: START,
    monthlyPrice: '500000',
    teachers: [
      { teacherId: main, role: 'main' },
      { teacherId: helper, role: 'assistant' },
    ],
  });
  await db.update(groupTeachers).set({ fromDate: START }).where(eq(groupTeachers.groupId, groupId));
  const studentId = await id('students', {
    fullName: 'Aliyev Jasur',
    guardians: [{ fullName: 'Aliyev Anvar', phone: '+998901234501', relation: 'father' }],
  });
  await call('POST', 'enrollments', admin, {
    studentId,
    groupId,
    startDate: addDays(today, -10),
  });
  await db.delete(lessons).where(eq(lessons.groupId, groupId));

  const add = async (key: string, date: string, startTime: string, over: object = {}) => {
    const [l] = await db
      .insert(lessons)
      .values({ groupId, date, startTime, endTime: '10:30', teacherId: main, ...over })
      .returning();
    ids[key] = l!.id;
  };
  await add('beforeStudents', addDays(today, -15), '09:00');
  await add('marked', addDays(today, -3), '09:00');
  await add('cancelled', addDays(today, -2), '09:00', {
    status: 'cancelled',
    cancelReason: 'Bayram',
    cancelSource: 'holiday',
    cancelledAt: noon,
  });
  await add('unmarked', addDays(today, -1), '09:00');
  await add('evening', today, '18:00', { teacherId: stand, endTime: '20:00' });
  await add('morning', today, '09:00');
  await add('tomorrow', addDays(today, 1), '09:00');
  const mark = await call('POST', `attendance/lessons/${ids['marked']}`, admin, {
    items: [{ studentId, status: 'absent' }],
  });
  expect(mark.statusCode).toBe(201);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('GET attendance/groups/:id/days (MT-02, T-566, FR-ATT-4)', () => {
  it('bugungacha boʻlgan darslar eskidan yangiga, holati bilan; ertangi dars yoʻq', async () => {
    const res = await days(tokens.get('admin')!);
    expect(res.statusCode).toBe(200);
    const d = res.json<GroupLessonDays>();
    expect(d.groupName).toBe('Kimyo (1-guruh)');
    expect(d.lessons.map((l) => [l.id, l.state])).toEqual([
      [ids['beforeStudents'], 'idle'],
      [ids['marked'], 'marked'],
      [ids['cancelled'], 'cancelled'],
      [ids['unmarked'], 'unmarked'],
      [ids['morning'], 'unmarked'],
      [ids['evening'], 'idle'],
    ]);
    expect(d.lessons.at(-1)).toMatchObject({ date: today, startTime: '18:00', endTime: '20:00' });
  });

  it('direktor, ustoz va yordamchi — bir xil roʻyxat', async () => {
    const admin = (await days(tokens.get('admin')!)).json<GroupLessonDays>();
    for (const token of [tokens.get('director')!, teacher, assistant])
      expect((await days(token)).json<GroupLessonDays>()).toEqual(admin);
  });

  it('oʻrinbosar — faqat oʻzining bugungi darsi (02 §3)', async () => {
    const res = await days(substitute);
    expect(res.json<GroupLessonDays>().lessons.map((l) => l.id)).toEqual([ids['evening']]);
  });

  it('forbidden: begona ustoz — 404, ota-ona va oʻquvchi — 403', async () => {
    expect((await days(stranger)).statusCode).toBe(404);
    expect((await days(tokens.get('guardian')!)).statusCode).toBe(403);
    expect((await days(tokens.get('student')!)).statusCode).toBe(403);
  });
});
