import type { RoleCode } from '@lg/contracts';
import { createDb, type Database, guardians, seed, studentGuardians, students } from '@lg/db';
import { eq } from 'drizzle-orm';
import { createUserWithRole, tokenFor, tokensForAllRoles } from './role-tokens.js';
import { createRealTestApp, type TestApp } from './test-app.js';
import { paperFile } from './test-paper.js';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH';
interface Person {
  id: string;
  userId: string;
  token: string;
}

const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;
export const dayAt = (offset: number): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(
    new Date(Date.now() + offset * 86_400_000),
  );

export interface TestsWorld {
  t: TestApp;
  db: Database;
  tokens: Map<RoleCode, string>;
  /** `teacher`: G1 va G2 asosiy; `assistant`: G1 yordamchi; `stranger`: G3 asosiy. */
  teacher: Person;
  assistant: Person;
  stranger: Person;
  g1: string;
  g2: string;
  g3: string;
  call: (
    m: Method,
    url: string,
    token: string,
    payload?: object,
  ) => ReturnType<TestApp['app']['inject']>;
  /** Botga ulangan oʻquvchi; `groups` — boshlangan sanasi bilan. */
  student: (name: string, groups: string[], from?: string) => Promise<Person>;
  parentOf: (studentId: string) => Promise<Person>;
  /** 5 savollik test (kalit `abcda`), standartda — darhol yuboriladi. */
  give: (token: string, body: object) => ReturnType<TestApp['app']['inject']>;
  solve: (testId: string, token: string, answers?: string) => Promise<void>;
}

type Call = TestsWorld['call'];
type MakePerson = (id: string, userId: string, role: RoleCode) => Promise<Person>;

/** Bitta kurs va xonada guruh ochuvchi. */
async function groupMaker(call: Call, admin: string) {
  const courseId = idOf(
    await call('POST', 'courses', admin, {
      name: 'Kimyo',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    }),
  );
  const roomId = idOf(await call('POST', 'rooms', admin, { name: 'Xona 1', capacity: 40 }));
  return async (name: string, teachers: { teacherId: string; role: string }[]) =>
    idOf(
      await call('POST', 'groups', admin, {
        courseId,
        roomId,
        name,
        maxStudents: 30,
        startDate: '2026-11-01',
        monthlyPrice: '500000',
        teachers,
      }),
    );
}

/** Oʻquvchi va ota-ona yaratuvchi (ikkalasi ham botga ulangan). */
function familyMaker(
  db: Database,
  call: Call,
  admin: string,
  person: MakePerson,
): Pick<TestsWorld, 'student' | 'parentOf'> {
  let phone = 0;
  return {
    student: async (fullName, groups, from = '2026-11-01') => {
      phone += 1;
      const id = idOf(
        await call('POST', 'students', admin, {
          fullName,
          phone: `+99893${String(7_000_000 + phone)}`,
        }),
      );
      for (const groupId of groups)
        await call('POST', 'enrollments', admin, { studentId: id, groupId, startDate: from });
      const userId = await createUserWithRole(db, 'student');
      await db.update(students).set({ userId }).where(eq(students.id, id));
      return person(id, userId, 'student');
    },
    parentOf: async (studentId) => {
      const userId = await createUserWithRole(db, 'guardian');
      const [g] = await db
        .insert(guardians)
        .values({ userId, fullName: 'Test Ota-ona', phone: `+99894${7_000_000 + (phone += 1)}` })
        .returning();
      if (!g) throw new Error('ota-ona yozilmadi');
      await db
        .insert(studentGuardians)
        .values({ studentId, guardianId: g.id, relation: 'father', isPrimary: true });
      return person(g.id, userId, 'guardian');
    },
  };
}

/** 5 savollik test berish va uni oʻquvchi nomidan topshirish. */
const testActions = (db: Database, call: Call): Pick<TestsWorld, 'give' | 'solve'> => ({
  give: async (token, body) =>
    call('POST', 'tests/online', token, {
      title: 'Alkanlar',
      date: dayAt(0),
      questionCount: 5,
      key: { text: 'abcda' },
      fileId: await paperFile(db),
      send: true,
      ...body,
    }),
  solve: async (testId, token, answers = 'abcda') => {
    await call('POST', `tests/${testId}/attempt`, token);
    const done = await call('POST', `tests/${testId}/attempt/submit`, token, {
      answers: Object.fromEntries([...answers].map((a, i) => [String(i + 1), a])),
    });
    if (done.statusCode !== 201) throw new Error(`topshirilmadi: ${done.body}`);
  },
});

/** T-535 testlari uchun: uch guruh, uch ustoz (biri yordamchi) va oʻquvchilar yaratuvchi. */
export async function createTestsWorld(): Promise<TestsWorld> {
  const t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  const db = createDb(t.db.url, { max: 2 });
  const tokens = await tokensForAllRoles(t, db);
  const admin = tokens.get('admin') ?? '';
  const call: Call = (method, url, token, payload) =>
    t.app.inject({
      method,
      url: `/api/${url}`,
      payload,
      headers: { authorization: `Bearer ${token}` },
    });
  const person: MakePerson = async (id, userId, role) => ({
    id,
    userId,
    token: await tokenFor(t, db, userId, role),
  });
  const staff = async () => {
    const id = await createUserWithRole(db, 'teacher');
    return person(id, id, 'teacher');
  };
  const [teacher, assistant, stranger] = [await staff(), await staff(), await staff()];
  const group = await groupMaker(call, admin);
  return {
    t,
    db,
    tokens,
    teacher,
    assistant,
    stranger,
    g1: await group('Kimyo 1', [
      { teacherId: teacher.id, role: 'main' },
      { teacherId: assistant.id, role: 'assistant' },
    ]),
    g2: await group('Kimyo 2', [{ teacherId: teacher.id, role: 'main' }]),
    g3: await group('Kimyo 3', [{ teacherId: stranger.id, role: 'main' }]),
    call,
    ...familyMaker(db, call, admin, person),
    ...testActions(db, call),
  };
}
