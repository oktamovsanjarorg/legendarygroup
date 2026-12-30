import type { AttendanceStatus, TestItem, TestScoreSheet } from '@lg/contracts';
import { attendance, closeDb, lessons, teacherStudentCodes } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestsWorld, dayAt, type TestsWorld } from '../../test/tests-fixture.js';

let w: TestsWorld;
type Person = TestsWorld['teacher'];
let ali: Person;
let vali: Person;
let sami: Person;

beforeAll(async () => {
  w = await createTestsWorld();
  ali = await w.student('Aliyev Ali', [w.g1, w.g2]);
  vali = await w.student('Valiyev Vali', [w.g1]);
  sami = await w.student('Samiyev Sami', [w.g1]);
  const codes = { groupId: w.g1, items: [{ studentId: ali.id, code: 104 }] };
  const saved = await w.call('PUT', 'teacher-codes', w.teacher.token, codes);
  expect(saved.statusCode, saved.body).toBeLessThan(300);
  // Kodi hali toʻldirilmagan eski oʻquvchi (T-554: soatlik ish toʻldirguncha)
  await w.db.delete(teacherStudentCodes).where(eq(teacherStudentCodes.studentId, sami.id));
});
afterAll(async () => {
  await closeDb(w.db);
  await w.t.close();
});

const paperTest = async (date = dayAt(0)) => {
  const body = { groupId: w.g1, title: 'Yanvar kirish testi', date, maxScore: 100 };
  const res = await w.call('POST', 'tests', w.teacher.token, body);
  expect(res.statusCode, res.body).toBe(201);
  return res.json<TestItem>().id;
};
const mark = async (
  o: { groupId: string; date: string; startTime: string },
  marks: [Person, AttendanceStatus][],
) => {
  const [lesson] = await w.db
    .insert(lessons)
    .values({
      ...o,
      endTime: o.startTime.replace(':00', ':50'),
      teacherId: w.teacher.id,
      status: 'done',
    })
    .returning();
  await w.db.insert(attendance).values(
    marks.map(([p, status]) => ({
      lessonId: lesson!.id,
      studentId: p.id,
      status,
      lateMinutes: status === 'late' ? 5 : null,
      markedBy: w.teacher.id,
    })),
  );
};
const sheet = async (id: string, token: string) => {
  const res = await w.call('GET', `tests/${id}/score-sheet`, token);
  expect(res.statusCode, res.body).toBe(200);
  return res.json<TestScoreSheet>();
};

describe('T-556 ball kiritish varagʻi (FR-GRD-3)', () => {
  it('guruh roʻyxati titul kodi bilan; kod berilmagan boʻlsa — umumiy raqam (T-128)', async () => {
    const got = await sheet(await paperTest(), w.assistant.token);
    expect(got.groupNames).toEqual(['Kimyo 1']);
    expect(got.students.map((s) => s.fullName)).toEqual([
      'Aliyev Ali',
      'Samiyev Sami',
      'Valiyev Vali',
    ]);
    expect(got.students[0]).toEqual({
      id: ali.id,
      fullName: 'Aliyev Ali',
      code: 104,
      absent: false,
    });
    expect(got.students[1]!.code).toBeGreaterThan(10_000);
    // T-554: guruhga yozilganda kod oʻzi berilgan
    expect(got.students[2]!.code).toBeLessThan(1000);
  });

  it('kelmagan — test kuni shu guruh darslarining hech birida boʻlmagan (sababli ham)', async () => {
    const date = dayAt(-1);
    const id = await paperTest(date);
    const absent = async () =>
      (await sheet(id, w.teacher.token)).students.filter((s) => s.absent).map((s) => s.id);
    expect(await absent()).toEqual([]);

    // Boshqa guruh darsi va boshqa kun hisobga olinmaydi.
    await mark({ groupId: w.g2, date, startTime: '08:00' }, [[ali, 'absent']]);
    await mark({ groupId: w.g1, date: dayAt(-2), startTime: '10:00' }, [[sami, 'absent']]);
    expect(await absent()).toEqual([]);

    await mark({ groupId: w.g1, date, startTime: '10:00' }, [
      [ali, 'late'],
      [sami, 'excused'],
      [vali, 'absent'],
    ]);
    expect(await absent()).toEqual([sami.id, vali.id]);

    // Shu kungi ikkinchi darsga kelgan — testda bor.
    await mark({ groupId: w.g1, date, startTime: '12:00' }, [[vali, 'present']]);
    expect(await absent()).toEqual([sami.id]);
  });

  it('begona ustoz — 404; oʻquvchi va ota-ona — 403 (forbidden)', async () => {
    const id = await paperTest();
    const code = async (token: string) =>
      (await w.call('GET', `tests/${id}/score-sheet`, token)).statusCode;
    expect(await code(w.stranger.token)).toBe(404);
    expect(await code(ali.token)).toBe(403);
    expect(await code((await w.parentOf(ali.id)).token)).toBe(403);
  });
});
