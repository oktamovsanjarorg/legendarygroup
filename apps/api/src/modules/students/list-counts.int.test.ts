import type { RoleCode, StudentCounts, StudentListResult } from '@lg/contracts';
import { closeDb, createDb, type Database, seed } from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

/** T-524: roʻyxat boʻlimlari soni — oʻquvchilar (faol · guruhsiz · arxiv). */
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

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const courseId = await post('courses', {
    name: 'Sanoq kursi',
    defaultMonthlyPrice: '500000',
    lessonDurationMin: 90,
  });
  const groupId = await post('groups', {
    courseId,
    name: 'S-1',
    maxStudents: 10,
    startDate: start,
  });
  const inGroup = await post('students', { fullName: 'Guruhli Aliyev' });
  await post('students', { fullName: 'Guruhsiz Valiyev' });
  await post('students', { fullName: 'Guruhsiz Karimov' });
  const old = await post('students', { fullName: 'Arxiv Toshev' });
  await post('enrollments', { studentId: inGroup, groupId, startDate: start });
  await post(`students/${old}/archive`, {});
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-524 oʻquvchilar boʻlimlari', () => {
  it('soni: faol 3, guruhsiz 2, arxiv 1; qidiruv bilan', async () => {
    expect(await get<StudentCounts>('students/counts')).toEqual({
      active: 3,
      noGroup: 2,
      archived: 1,
    });
    expect(await get<StudentCounts>('students/counts?q=guruhsiz')).toEqual({
      active: 2,
      noGroup: 2,
      archived: 0,
    });
  });

  it('group=none — faqat hech bir guruhda boʻlmagan faol oʻquvchilar', async () => {
    const r = await get<StudentListResult>('students?group=none&sort=name');
    expect(r.items.map((s) => s.fullName)).toEqual(['Guruhsiz Karimov', 'Guruhsiz Valiyev']);
  });

  it('ustoz — faqat oʻz guruhlari doirasida (biriktirilmagan — 0)', async () => {
    expect(await get<StudentCounts>('students/counts', 'teacher')).toEqual({
      active: 0,
      noGroup: 0,
      archived: 0,
    });
  });

  it('tokensiz — 401', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/api/students/counts' });
    expect(res.statusCode).toBe(401);
  });
});
