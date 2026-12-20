import type { RoleCode, StudentCounts, StudentListResult } from '@lg/contracts';
import { closeDb, createDb, type Database, seed } from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

/** T-524: fan (guruh yorligʻi) va guruh filtri; ism tartibi apostrof/harf kattaligiga qaramaydi. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
const start = addDays(formatDateToYmd(new Date()), -10);

const call = (method: 'GET' | 'POST', url: string, role: RoleCode = 'admin', payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${tokens.get(role) ?? ''}` },
  });
const get = async <T>(url: string, role: RoleCode = 'admin'): Promise<T> => {
  const res = await call('GET', url, role);
  expect(res.statusCode, `${url}: ${res.body}`).toBe(200);
  return res.json<T>();
};
const post = async (url: string, body: object) => {
  const res = await call('POST', url, 'admin', body);
  expect(res.statusCode, `${url}: ${res.body}`).toBeLessThan(300);
  return res.json<{ id: string }>().id;
};

let kimyo1 = '';

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  // Prod'dagidek: bitta kurs «1-guruh», fan — guruh yorligʻida, nomlar har xil yozilgan.
  const courseId = await post('courses', {
    name: '1-guruh',
    defaultMonthlyPrice: '500000',
    lessonDurationMin: 90,
  });
  const group = (name: string, subject?: string) =>
    post('groups', {
      courseId,
      name,
      maxStudents: 10,
      startDate: start,
      ...(subject ? { subject } : {}),
    });
  kimyo1 = await group('Kimyo (1-guruh )', 'Kimyo');
  const kimyo2 = await group('Kimyo(2-guruh)', 'kimyo');
  const ingliz = await group('Ingiliz tili');
  const enrol = async (fullName: string, groupId: string) => {
    const studentId = await post('students', { fullName });
    await post('enrollments', { studentId, groupId, startDate: start });
  };
  await enrol('Oʻrinboyeva Malika', kimyo1);
  await enrol("O'rinboyev Jasur", kimyo2);
  await enrol('O’rinov Sardor', ingliz);
  await enrol('Orifov Bek', kimyo1);
  await enrol('aliyev Vali', ingliz);
  await enrol('Gʻaniyeva Shahzoda', kimyo2);
  await enrol('Gafurov Ali', kimyo1);
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

const names = async (url: string) =>
  (await get<StudentListResult>(url)).items.map((s) => s.fullName);

describe('T-524 ism tartibi', () => {
  it("Ism (A–Z): oʻ/o'/o’ bir xil, kichik harf ham oʻz joyida; sahifalar uzilmaydi", async () => {
    const want = [
      'aliyev Vali',
      'Gafurov Ali',
      'Gʻaniyeva Shahzoda',
      'Orifov Bek',
      "O'rinboyev Jasur",
      'Oʻrinboyeva Malika',
      'O’rinov Sardor',
    ];
    expect(await names('students?sort=name')).toEqual(want);
    const first = await get<StudentListResult>('students?sort=name&limit=3');
    const rest = await names(`students?sort=name&limit=10&cursor=${first.nextCursor ?? ''}`);
    expect([...first.items.map((s) => s.fullName), ...rest]).toEqual(want);
  });
});

describe('T-524 fan va guruh filtri', () => {
  it('fan — guruh yorligʻi boʻyicha (katta-kichik harf, boʻshliq farqsiz)', async () => {
    expect(await names('students?sort=name&subject=Kimyo')).toEqual([
      'Gafurov Ali',
      'Gʻaniyeva Shahzoda',
      'Orifov Bek',
      "O'rinboyev Jasur",
      'Oʻrinboyeva Malika',
    ]);
    expect(await names('students?subject=Fizika')).toEqual([]);
  });

  it('guruh va fan — boʻlimlar sonida ham hisobga olinadi', async () => {
    expect(await get<StudentCounts>(`students/counts?groupId=${kimyo1}`)).toEqual({
      active: 3,
      noGroup: 0,
      archived: 0,
    });
    expect((await get<StudentCounts>('students/counts?subject=kimyo')).active).toBe(5);
  });
});
