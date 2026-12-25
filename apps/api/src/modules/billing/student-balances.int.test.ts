import type { RoleCode, StudentBalanceItem, StudentLedgerSummary } from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  guardians,
  ledgerEntries,
  seed,
  studentGuardians,
  students,
} from '@lg/db';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let parent = '';
const id = { debt: '', advance: '', zero: '' };

const get = (path: string, token: string) =>
  t.app.inject({
    method: 'GET',
    url: `/api/billing/${path}`,
    headers: { authorization: `Bearer ${token}` },
  });
const balances = async (ids: string[], token = tokens.get('admin')!) =>
  (await get(`balances?ids=${ids.join(',')}`, token)).json<{ items: StudentBalanceItem[] }>().items;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const add = async (name: string, amounts: bigint[]) => {
    const [s] = await db
      .insert(students)
      .values({ fullName: name, searchName: name.toLowerCase() })
      .returning({ id: students.id });
    for (const amount of amounts)
      await db.insert(ledgerEntries).values({
        studentId: s!.id,
        entryType: amount > 0n ? 'invoice' : 'payment',
        amount,
        refTable: 'test',
        refId: randomUUID(),
      });
    return s!.id;
  };
  id.debt = await add('Qarzdor', [650_000n, 650_000n, -300_000n]);
  id.advance = await add('Avansli', [650_000n, -900_000n]);
  id.zero = await add('Yangi', []);
  const userId = await createUserWithRole(db, 'guardian', '+998905550001');
  const [g] = await db
    .insert(guardians)
    .values({ fullName: 'Ota-ona', phone: '+998905550001', userId })
    .returning({ id: guardians.id });
  await db
    .insert(studentGuardians)
    .values({ studentId: id.debt, guardianId: g!.id, relation: 'guardian' });
  parent = await tokenFor(t, db, userId, 'guardian');
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-527: roʻyxat uchun oʻquvchilar balansi bitta soʻrovda', () => {
  it('har biri `ledger/:id/summary` bilan bir xil; hisobi yoʻq — 0', async () => {
    const all = [id.debt, id.advance, id.zero];
    const items = await balances(all);
    expect(new Map(items.map((i) => [i.studentId, i.balance]))).toEqual(
      new Map([
        [id.debt, '-1000000'],
        [id.advance, '250000'],
        [id.zero, '0'],
      ]),
    );
    for (const s of all) {
      const one = (
        await get(`ledger/${s}/summary`, tokens.get('admin')!)
      ).json<StudentLedgerSummary>();
      expect(items.find((i) => i.studentId === s)?.balance).toBe(one.balance);
    }
  });

  it('forbidden: begona oʻquvchi tushib qoladi; ruxsatsiz rol — 403; tokensiz — 401', async () => {
    const all = [id.debt, id.advance];
    expect((await balances(all, parent)).map((i) => i.studentId)).toEqual([id.debt]);
    const res = await get(`balances?ids=${id.debt}`, tokens.get('teacher')!);
    expect(res.statusCode).toBe(403);
    expect((await get(`balances?ids=${id.debt}`, '')).statusCode).toBe(401);
  });

  it('notoʻgʻri yoki 100 tadan koʻp id — 400', async () => {
    expect((await get('balances?ids=x', tokens.get('admin')!)).statusCode).toBe(400);
    const many = Array.from({ length: 101 }, () => randomUUID()).join(',');
    expect((await get(`balances?ids=${many}`, tokens.get('admin')!)).statusCode).toBe(400);
  });
});
