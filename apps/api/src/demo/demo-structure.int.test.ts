import { closeDb, createDb, type Database, seed } from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GroupsService } from '../modules/org/index.js';
import { createUserWithRole } from '../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../test/test-app.js';
import { demoAttendance, demoStudentName, roll } from './demo-data.js';
import { seedStructure, type StructureDeps } from './demo-structure.js';

let t: TestApp;
let db: Database;
let deps: StructureDeps;
const today = formatDateToYmd(new Date());

const counts = async () => {
  const [row] = await db.execute<Record<string, number>>(sql`SELECT
    (SELECT count(*) FROM groups WHERE status = 'active')::int AS groups,
    (SELECT count(*) FROM students)::int AS students,
    (SELECT count(*) FROM enrollments)::int AS enrollments,
    (SELECT count(*) FROM lessons WHERE date < ${today} AND status = 'done')::int AS past,
    (SELECT count(*) FROM lessons WHERE date >= ${today})::int AS upcoming,
    (SELECT count(*) FROM attendance)::int AS marks,
    (SELECT count(*) FROM attendance WHERE status = 'absent')::int AS absent`);
  if (!row) throw new Error('sanoq qaytmadi');
  return row;
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  const actorId = await createUserWithRole(db, 'director');
  deps = {
    db,
    groupsService: t.app.get(GroupsService),
    ctx: { actorId, actorRole: 'director', ip: null, userAgent: 'test', requestId: null },
    start: addDays(today, -35),
    today,
  };
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('demo tuzilmasi (R-02c)', () => {
  it('3 guruh, 40 oʻquvchi, 5 haftalik dars va davomat; kelgusi darslar jadvaldan', async () => {
    expect(await seedStructure(deps)).toBe(true);
    const c = await counts();
    expect(c).toMatchObject({ groups: 3, students: 40, enrollments: 40, past: 45 });
    // Har oʻtgan darsda guruhning hamma oʻquvchisi belgilangan: 15 × (13 + 14 + 13).
    expect(c['marks']).toBe(15 * 40);
    expect(c['absent']).toBeGreaterThan(0);
    expect(c['upcoming']).toBeGreaterThan(0);
  });

  it('idempotent: qayta ishga tushirish hech narsa qoʻshmaydi', async () => {
    const before = await counts();
    expect(await seedStructure(deps)).toBe(false);
    expect(await counts()).toEqual(before);
  });

  it('maʼlumot deterministik: 40 ta takrorlanmas ism, davomatning toʻrt holati ham bor', () => {
    const names = Array.from({ length: 40 }, (_, i) => demoStudentName(i).fullName);
    expect(new Set(names).size).toBe(40);
    const seen = new Set(Array.from({ length: 100 }, (_, r) => demoAttendance(r)));
    expect(seen.size).toBe(4);
    expect(roll(3, 7)).toBe(roll(3, 7));
  });
});
