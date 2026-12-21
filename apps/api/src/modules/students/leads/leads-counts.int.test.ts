import type { LeadCounts, RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, seed } from '@lg/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokensForAllRoles } from '../../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../../test/test-app.js';

/** T-524: lidlar bosqichlari soni (tab yonida). */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;

const call = (method: 'GET' | 'POST', url: string, role: RoleCode = 'admin', payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${tokens.get(role) ?? ''}` },
  });
const get = async <T>(url: string): Promise<T> => {
  const res = await call('GET', url);
  expect(res.statusCode, `${url}: ${res.body}`).toBe(200);
  return res.json<T>();
};
const post = async (url: string, body: object) => {
  const res = await call('POST', url, 'admin', body);
  expect(res.statusCode, `${url}: ${res.body}`).toBeLessThan(300);
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  await post('leads', { fullName: 'Lid Birinchi', phone: '+998901110001' });
  await post('leads', { fullName: 'Lid Ikkinchi', phone: '+998901110002' });
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-524 lidlar bosqichlari soni', () => {
  it('har bosqich soni; qidiruv bilan', async () => {
    const all = await get<LeadCounts>('leads/counts');
    expect(all).toEqual({ new: 2, contacted: 0, trial: 0, won: 0, lost: 0 });
    const one = await get<LeadCounts>(`leads/counts?q=${encodeURIComponent('ikkinchi')}`);
    expect(one.new).toBe(1);
  });

  it('forbidden: lead.manage yoʻq (ustoz) — 403', async () => {
    expect((await call('GET', 'leads/counts', 'teacher')).statusCode).toBe(403);
  });
});
