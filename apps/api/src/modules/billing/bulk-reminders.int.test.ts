import type {
  BulkReminderPreview,
  BulkReminderResponse,
  DebtorListResponse,
  RoleCode,
} from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  auditLogs,
  guardians,
  invoices,
  ledgerEntries,
  notifications,
  paymentReminders,
  seed,
  studentGuardians,
  students,
  users,
} from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { and, eq, inArray, like } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUserWithRole, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { PermissionsService } from '../rbac/index.js';
import { DebtRemindersService } from './debt-reminders.service.js';

const TODAY = formatDateToYmd(new Date());

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
/** Har test oʻz oilalari bilan: `payment_reminders` oʻzgarmas jadval, tozalab boʻlmaydi. */
let tag = '';
let ids: Record<string, string> = {};
let phones = 0;

const call = (method: 'GET' | 'POST', url: string, role: RoleCode = 'admin', payload?: object) =>
  t.app.inject({
    method,
    url: `/api/billing/debtors${url}`,
    headers: { authorization: `Bearer ${tokens.get(role)!}` },
    ...(payload && { payload }),
  });
const preview = async (q = '') =>
  (await call('GET', `/remind-preview?search=${tag}${q}`)).json<BulkReminderPreview>();
const send = async (studentIds: string[]) =>
  (await call('POST', '/remind', 'admin', { studentIds })).json<BulkReminderResponse>();
const names = (p: BulkReminderPreview) => p.items.map((i) => i.name.split(' ')[1]).sort();
const messages = () =>
  db
    .select()
    .from(notifications)
    .where(and(eq(notifications.type, 'billing_reminder'), like(notifications.body, `%${tag}%`)));

async function addParent(o: { linked?: boolean; blocked?: boolean } = {}) {
  const n = ++phones;
  const phone = `+998907770${String(n).padStart(3, '0')}`;
  const userId = await createUserWithRole(db, 'guardian', phone);
  await db
    .update(users)
    .set({
      telegramId: o.linked === false ? null : BigInt(880_000 + n),
      botBlockedAt: o.blocked ? new Date() : null,
    })
    .where(eq(users.id, userId));
  const [g] = await db
    .insert(guardians)
    .values({ fullName: `Ota-ona ${tag}`, phone, userId })
    .returning();
  return g!.id;
}

async function addDebtor(
  key: string,
  guardianId: string,
  o: { late?: number; notify?: boolean; archived?: boolean; debt?: bigint } = {},
) {
  const name = `${tag} ${key}`;
  const [s] = await db
    .insert(students)
    .values({
      fullName: name,
      searchName: name.toLowerCase(),
      archivedAt: o.archived ? new Date() : null,
    })
    .returning();
  ids[key] = s!.id;
  await db.insert(studentGuardians).values({
    studentId: s!.id,
    guardianId,
    relation: 'mother',
    isPrimary: true,
    notify: o.notify ?? true,
  });
  const debt = o.debt ?? 400_000n;
  if (debt === 0n) return;
  const dueDate = addDays(TODAY, -(o.late ?? 10));
  const [inv] = await db
    .insert(invoices)
    .values({ studentId: s!.id, period: dueDate.slice(0, 7), dueDate, total: debt })
    .returning();
  await db.insert(ledgerEntries).values({
    studentId: s!.id,
    entryType: 'invoice',
    amount: debt,
    refTable: 'invoices',
    refId: inv!.id,
  });
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
});

beforeEach(async () => {
  tag = `Oila${'ABCDEFGHIJ'[phones / 7]}`;
  ids = {};
  const family = await addParent();
  await addDebtor('Aka', family, { late: 40, debt: 1_600_000n });
  await addDebtor('Uka', family);
  await addDebtor('Yolgʻiz', await addParent());
  await addDebtor('Ulanmagan', await addParent({ linked: false }));
  await addDebtor('Bloklagan', await addParent({ blocked: true }));
  await addDebtor('Ovozsiz', await addParent(), { notify: false });
  await addDebtor('Arxivda', await addParent(), { archived: true });
  await addDebtor('Qarzsiz', await addParent(), { debt: 0n });
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('BR-21: «N kishiga eslatish» (T-561)', () => {
  it('koʻrib chiqish: faqat botda bor va qarzi borlar; koʻrsatish hech narsa yubormaydi', async () => {
    const p = await preview();
    expect(names(p)).toEqual(['Aka', 'Uka', 'Yolgʻiz']);
    expect(p.items[0]).toMatchObject({ guardian: `Ota-ona ${tag}`, debt: '1600000' });
    expect(p.remindedToday).toBe(0);
    expect(await messages()).toHaveLength(0);
    expect(names(await preview('&bucket=d30'))).toEqual(['Aka']);
  });

  it('yuborilgan matn — koʻrilgan matnning oʻzi; yetmaydigan va qarzsizga ketmaydi; audit bor', async () => {
    const p = await preview();
    expect(await send(Object.values(ids))).toEqual({ sent: 3, skipped: 5 });
    const sent = await messages();
    expect(sent.map((m) => m.body).sort()).toEqual(p.items.map((i) => i.text).sort());
    const rows = await db
      .select()
      .from(paymentReminders)
      .where(inArray(paymentReminders.studentId, Object.values(ids)));
    expect(rows).toHaveLength(3);
    const log = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, 'payment_reminder.send_many'));
    expect(log[0]?.after).toMatchObject({ sent: 3 });
  });

  it('takror va parallel bosish: bir kunda ikkinchi xabar yoʻq', async () => {
    const all = (await preview()).items.map((i) => i.studentId);
    const both = await Promise.all([send(all), send(all)]);
    expect(both[0].sent + both[1].sent).toBe(3);
    expect(await send(all)).toEqual({ sent: 0, skipped: 3 });
    expect(await messages()).toHaveLength(3);
    expect(await preview()).toEqual({ items: [], remindedToday: 3 });
  });

  it('avtomatik eslatma ham hisob: bugun olgan ota-onaga ketmaydi', async () => {
    await t.app.get(DebtRemindersService).processScheduledReminders();
    const auto = (await messages()).length;
    // Akaning qarzi 4 haftadan oshgan — unga avtomatik ketmaydi (BR-21), ukasiniki ketadi
    expect(auto).toBe(2);
    expect(await preview()).toEqual({ items: [], remindedToday: 3 });
    expect(await send(Object.values(ids))).toMatchObject({ sent: 0 });
    expect(await messages()).toHaveLength(auto);
  });

  it('bugun bittasi boʻyicha eslatma olgan ota-onaga boshqa farzandi boʻyicha ham ketmaydi', async () => {
    expect((await call('POST', `/${ids['Uka']}/remind`)).statusCode).toBe(201);
    const p = await preview();
    expect(names(p)).toEqual(['Yolgʻiz']);
    expect(p.remindedToday).toBe(2);
  });

  it('qoʻlda yuborilgandan keyin shu kuni avtomatigi ketmaydi', async () => {
    const all = (await preview()).items.map((i) => i.studentId);
    await send(all);
    await t.app.get(DebtRemindersService).processScheduledReminders();
    expect(await messages()).toHaveLength(3);
  });

  it('T-635: faqat koʻrish ruxsati (`billing.view`) bilan eslatma yuborilmaydi', async () => {
    const spy = vi.spyOn(t.app.get(PermissionsService), 'forUser');
    spy.mockResolvedValue(new Set(['billing.view']));
    try {
      expect((await call('GET', '/remind-preview')).statusCode).toBe(200);
      const many = await call('POST', '/remind', 'admin', { studentIds: [ids['Aka']!] });
      const one = await call('POST', `/${ids['Aka']!}/remind`);
      expect([many.statusCode, one.statusCode]).toEqual([403, 403]);
    } finally {
      spy.mockRestore();
    }
    expect(await messages()).toHaveLength(0);
  });

  it('ustoz va ota-ona: 403; boʻsh roʻyxat: 400', async () => {
    for (const role of ['teacher', 'guardian'] as const) {
      expect((await call('GET', '/remind-preview', role)).statusCode).toBe(403);
      const res = await call('POST', '/remind', role, { studentIds: [ids['Aka']!] });
      expect(res.statusCode).toBe(403);
    }
    expect((await call('POST', '/remind', 'admin', { studentIds: [] })).statusCode).toBe(400);
    expect(await messages()).toHaveLength(0);
  });

  it('roʻyxat: har muddatdagi son tanlovga bogʻliq emas; qidiruvga — bogʻliq', async () => {
    const list = async (q: string) =>
      (await call('GET', `?search=${tag}&${q}`)).json<DebtorListResponse>();
    const buckets = { all: 7, d0_7: 0, d8_30: 6, d30: 1 };
    expect(await list('')).toMatchObject({ count: 7, unreachableCount: 3, bucketCounts: buckets });
    const late = await list('bucket=d30');
    expect(late).toMatchObject({ count: 1, totalDebt: '1600000', bucketCounts: buckets });
  });
});
