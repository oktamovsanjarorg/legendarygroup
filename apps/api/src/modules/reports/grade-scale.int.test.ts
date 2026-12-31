import { DEFAULT_BRANCH_ID, type GradeScale } from '@lg/contracts';
import {
  closeDb,
  courses,
  createDb,
  type Database,
  grades,
  groups,
  groupTeachers,
  lessons,
  seed,
  students,
} from '@lg/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { ParentDigestRepository } from './parent-digest.repository.js';
import { teacherPerformance } from './reports-retention.js';

/** Bitta oʻquvchi 5 va 100 ballik guruhda birga oʻqiydi — oʻrtacha aralashib ketmasin. */
let t: TestApp;
let db: Database;
let teacherId = '';
let studentId = '';

async function lessonWithGrade(scale: GradeScale, date: string, value: number) {
  const [course] = await db
    .insert(courses)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      name: `K ${scale}`,
      defaultMonthlyPrice: 1n,
      lessonDurationMin: 60,
    })
    .returning();
  const [group] = await db
    .insert(groups)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      courseId: course!.id,
      name: `G ${scale}`,
      monthlyPrice: 1n,
      maxStudents: 10,
      startDate: '2026-08-01',
      gradingConfig: { scale, kinds: ['homework'] },
    })
    .returning();
  await db
    .insert(groupTeachers)
    .values({ groupId: group!.id, teacherId, role: 'main', fromDate: '2026-08-01' });
  const [lesson] = await db
    .insert(lessons)
    .values({ groupId: group!.id, date, startTime: '10:00', endTime: '11:00', teacherId })
    .returning();
  await db
    .insert(grades)
    .values({ lessonId: lesson!.id, studentId, kind: 'homework', value, createdBy: teacherId });
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  teacherId = await createUserWithRole(db, 'teacher');
  const [s] = await db
    .insert(students)
    .values({ branchId: DEFAULT_BRANCH_ID, fullName: 'A', searchName: 'a' })
    .returning();
  studentId = s!.id;
  await lessonWithGrade('0_5', '2026-11-02', 4);
  await lessonWithGrade('0_100', '2026-12-02', 90);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('BR-33: har xil shkaladagi baholar oʻrtachasi', () => {
  const average = (from: string, to: string) =>
    t.app.get(ParentDigestRepository).getStudentAverageGrade(studentId, from, to, 'homework');

  it('ota-ona hisoboti: bitta shkalada — oʻsha shkalada, aralashda — 100 ballikda', async () => {
    expect(await average('2026-11-01', '2026-11-30')).toBe(4);
    expect(await average('2026-12-01', '2026-12-31')).toBe(90);
    expect(await average('2026-11-01', '2026-12-31')).toBe(85);
    expect(await average('2026-10-01', '2026-10-31')).toBeNull();
  });

  it('ustoz samaradorligi: 5 ballik 4 — 80% (4% emas)', async () => {
    const of = async (from: string, to: string) =>
      (await teacherPerformance(db, DEFAULT_BRANCH_ID, { from, to }, '2026-12-31')).find(
        (r) => r.teacherId === teacherId,
      )?.averageGradeScoreBp;
    expect(await of('2026-11-01', '2026-11-30')).toBe(8000);
    expect(await of('2026-11-01', '2026-12-31')).toBe(8500);
  });
});
