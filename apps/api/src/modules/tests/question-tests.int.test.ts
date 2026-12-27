import type {
  AttemptView,
  OnlineTestView,
  QuestionImportPreview,
  RoleCode,
  TeacherQuestionsView,
} from '@lg/contracts';
import { closeDb, createDb, type Database, seed, students } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { linkParentOnBot } from '../../test/parent-link.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let admin: string;
let teacher: string;
let stranger: string;
let pupil: string;
let groups: string[] = [];

type Method = 'GET' | 'POST' | 'PUT';
const call = (method: Method, url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;

const CSV =
  'Savol;A;B;C;D;Toʻgʻri;Ball\n2+2?;3;4;5;6;B;2\nPoytaxt?;Toshkent;Buxoro;;;A;\n;x;y;;;A;\n';
const b64 = (s: string) => Buffer.from(s).toString('base64');

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  admin = tokens.get('admin')!;
  const teacherId = await createUserWithRole(db, 'teacher');
  teacher = await tokenFor(t, db, teacherId, 'teacher');
  stranger = await tokenFor(t, db, await createUserWithRole(db, 'teacher'), 'teacher');
  const courseId = idOf(
    await call('POST', 'courses', admin, {
      name: 'Kimyo',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    }),
  );
  for (const n of [1, 2]) {
    const roomId = idOf(await call('POST', 'rooms', admin, { name: `Xona Q${n}`, capacity: 20 }));
    groups.push(
      idOf(
        await call('POST', 'groups', admin, {
          courseId,
          roomId,
          name: `CHEM-Q-0${n}`,
          maxStudents: 15,
          startDate: '2026-11-01',
          monthlyPrice: '500000',
          teachers: [{ teacherId, role: 'main' }],
        }),
      ),
    );
  }
  const studentId = idOf(
    await call('POST', 'students', admin, { fullName: 'Savol Oʻquvchi', phone: '+998931230101' }),
  );
  await call('POST', 'enrollments', admin, {
    studentId,
    groupId: groups[0],
    startDate: '2026-11-01',
  });
  const userId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId }).where(eq(students.id, studentId));
  await linkParentOnBot(db, studentId);
  pupil = await tokenFor(t, db, userId, 'student');
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('F-07 savollar bilan test: import, biriktirish, yechish', () => {
  it('import oldindan koʻrish: xato qator raqami bilan, saqlanmaydi', async () => {
    const res = await call('POST', 'tests/online/questions/preview', teacher, {
      fileName: 'test.csv',
      fileBase64: b64(CSV),
    });
    expect(res.statusCode).toBe(201);
    const p = res.json<QuestionImportPreview>();
    expect(p.questions).toHaveLength(2);
    expect(p.errors).toEqual([{ line: 4, message: 'Savol matni boʻsh.' }]);
    expect(p.totalPointsMilli).toBe('3000');
  });

  it('shablon yuklanadi va qaytadan import qilinadi; noma’lum format — xato', async () => {
    const tpl = await call('GET', 'tests/online/questions/template.xlsx', teacher);
    expect(tpl.statusCode).toBe(200);
    const res = await call('POST', 'tests/online/questions/preview', teacher, {
      fileName: 'shablon.xlsx',
      fileBase64: tpl.rawPayload.toString('base64'),
    });
    expect(res.json<QuestionImportPreview>()).toMatchObject({ errors: [], sectionsOk: true });
    expect(res.json<QuestionImportPreview>().questions).toHaveLength(2);
    const bad = await call('POST', 'tests/online/questions/preview', teacher, {
      fileName: 'a.pdf',
      fileBase64: b64('x'),
    });
    expect(bad.json<QuestionImportPreview>().errors[0]?.message).toMatch(/xlsx/u);
  });

  it('RBAC: oʻquvchi va ota-ona 403; begona ustoz guruhiga 404', async () => {
    const body = {
      groupIds: [groups[0]],
      title: 'X',
      date: '2026-12-18',
      questions: [{ text: 'q', options: ['a', 'b'], correct: 'a' }],
    };
    expect((await call('POST', 'tests/online/questions', pupil, body)).statusCode).toBe(403);
    expect(
      (await call('POST', 'tests/online/questions', tokens.get('guardian')!, body)).statusCode,
    ).toBe(403);
    expect((await call('POST', 'tests/online/questions', stranger, body)).statusCode).toBe(404);
  });

  it('2 guruhga biriktirish → ochish → oʻquvchi savollarni kalitsiz koʻradi, yechadi, natija', async () => {
    const created = await call('POST', 'tests/online/questions', teacher, {
      groupIds: groups,
      title: 'Kimyo 1',
      date: '2026-12-18',
      settings: { timeLimitMin: 20 },
      questions: [
        { text: '2+2?', options: ['3', '4', '5'], correct: 'b', pointsMilli: 2000 },
        { text: 'Poytaxt?', options: ['Toshkent', 'Buxoro'], correct: 'a', pointsMilli: 1000 },
      ],
    });
    expect(created.statusCode).toBe(201);
    const { tests } = created.json<{ tests: OnlineTestView[] }>();
    // T-535: nusxa emas — ikki guruhga bitta test, kalit bir joyda.
    expect(tests).toHaveLength(1);
    const mine = tests[0]!;
    expect(mine.groupId).toBeNull();
    expect(mine.targets.groups.map((g) => g.id).sort()).toEqual([...groups].sort());
    expect(mine).toMatchObject({ questionCount: 2, keyCount: 2, state: 'draft' });
    expect(mine.settings.variants).toBe(3);

    const list = (
      await call('GET', `tests/${mine.id}/questions`, teacher)
    ).json<TeacherQuestionsView>();
    expect(list.questions.map((q) => [q.correct, q.pointsMilli])).toEqual([
      ['b', 2000],
      ['a', 1000],
    ]);
    expect((await call('GET', `tests/${mine.id}/questions`, pupil)).statusCode).toBe(403);

    expect((await call('POST', `tests/${mine.id}/open`, teacher)).statusCode).toBe(201);
    const a = (await call('POST', `tests/${mine.id}/attempt`, pupil)).json<AttemptView>();
    expect(a.questions.map((q) => q.text)).toEqual(['2+2?', 'Poytaxt?']);
    expect(JSON.stringify(a.questions)).not.toContain('correct');
    await call('PUT', `tests/${mine.id}/attempt/answers`, pupil, {
      clientSeq: 1,
      answers: { '1': 'b', '2': 'b' },
    });
    const done = (
      await call('POST', `tests/${mine.id}/attempt/submit`, pupil, {})
    ).json<AttemptView>();
    expect(done.score).toMatchObject({ rawMilli: '2000', maxMilli: '3000', correct: 1, wrong: 1 });
  });

  it('urinish boshlangach savollar almashtirilmaydi (409); boshlanmaganda almashadi', async () => {
    const make = async () =>
      (
        await call('POST', 'tests/online/questions', teacher, {
          groupIds: [groups[0]],
          title: 'Almashtirish',
          date: '2026-12-18',
          questions: [{ text: 'q1', options: ['a', 'b'], correct: 'a' }],
        })
      ).json<{ tests: OnlineTestView[] }>().tests[0]!;
    const fresh = await make();
    const put = await call('PUT', `tests/${fresh.id}/questions`, teacher, {
      questions: [
        { text: 'n1', options: ['a', 'b'], correct: 'b' },
        { text: 'n2', options: ['a', 'b'], correct: 'a' },
      ],
    });
    expect(put.statusCode).toBe(200);
    expect(put.json<OnlineTestView>()).toMatchObject({ questionCount: 2, keyCount: 2 });
    await call('POST', `tests/${fresh.id}/open`, teacher);
    await call('POST', `tests/${fresh.id}/attempt`, pupil);
    const locked = await call('PUT', `tests/${fresh.id}/questions`, teacher, {
      questions: [{ text: 'z', options: ['a', 'b'], correct: 'a' }],
    });
    expect(locked.statusCode).toBe(409);
  });
});
