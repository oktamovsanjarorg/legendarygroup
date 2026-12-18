import { type ChildNotificationSettings, DEFAULT_BRANCH_ID, type RoleCode } from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  guardians,
  notifications,
  seed,
  studentGuardians,
  students,
  users,
} from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../../test/test-app.js';
import { NotificationsService } from '../../notifications/index.js';
import { ParentDigestService } from '../../reports/parent-digest.service.js';
import { TelegramOutbox } from '../../telegram/index.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let parentUserId: string;
let parentToken: string;
let ali: string;
let vali: string;
let stranger: string;

const URL = 'guardian/notification-settings';
const call = (method: 'GET' | 'PATCH', token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${URL}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });

async function student(name: string): Promise<string> {
  const [s] = await db
    .insert(students)
    .values({ branchId: DEFAULT_BRANCH_ID, fullName: name, searchName: name.toLowerCase() })
    .returning();
  return s!.id;
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  parentUserId = await createUserWithRole(db, 'guardian', '+998905550266');
  parentToken = await tokenFor(t, db, parentUserId, 'guardian');
  await db.update(users).set({ telegramId: 902660001n }).where(eq(users.id, parentUserId));
  const [g] = await db
    .insert(guardians)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      userId: parentUserId,
      fullName: 'Ota',
      phone: '+998905550266',
    })
    .returning();
  ali = await student('Ali T266');
  vali = await student('Vali T266');
  stranger = await student('Begona T266');
  await db.insert(studentGuardians).values([
    { studentId: ali, guardianId: g!.id, relation: 'father' },
    { studentId: vali, guardianId: g!.id, relation: 'father' },
  ]);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-266: ota-ona sozlamalari — farzand boʻyicha xabarlar (C-04)', () => {
  it('standart: har farzand, hamma tur yoqilgan, hisobot kuni — yakshanba', async () => {
    const res = await call('GET', parentToken);
    expect(res.statusCode).toBe(200);
    const body = res.json<ChildNotificationSettings>();
    expect(body.weeklyReportDay).toBe(7);
    expect(body.children.map((c) => c.studentName)).toEqual(['Ali T266', 'Vali T266']);
    expect(body.children[0]!.preferences.every((p) => p.enabled)).toBe(true);
    expect(body.children[0]!.preferences.map((p) => p.type)).not.toContain('attendance_absent');
  });

  it('forbidden: ustoz, oʻquvchi, admin — 403; begona farzand — 404; majburiy tur — 400', async () => {
    for (const role of ['teacher', 'student', 'admin'] as const)
      expect((await call('GET', tokens.get(role)!)).statusCode).toBe(403);
    const foreign = await call('PATCH', parentToken, {
      children: [{ studentId: stranger, preferences: { grade_recorded: false } }],
    });
    expect(foreign.statusCode).toBe(404);
    const mandatory = await call('PATCH', parentToken, {
      children: [{ studentId: ali, preferences: { attendance_absent: false } }],
    });
    expect(mandatory.statusCode).toBe(400);
  });

  it('Alining test natijasi oʻchiriladi — Aliga kelmaydi, Valiga keladi; kun saqlanadi', async () => {
    const res = await call('PATCH', parentToken, {
      weeklyReportDay: 3,
      children: [{ studentId: ali, preferences: { test_results_published: false } }],
    });
    expect(res.statusCode).toBe(200);
    const body = res.json<ChildNotificationSettings>();
    expect(body.weeklyReportDay).toBe(3);
    const aliPrefs = body.children.find((c) => c.studentId === ali)!.preferences;
    expect(aliPrefs.find((p) => p.type === 'test_results_published')?.enabled).toBe(false);

    const add = vi.spyOn(t.app.get(TelegramOutbox), 'enqueue').mockResolvedValue('job');
    const svc = t.app.get(NotificationsService);
    const payload = { studentName: 'x', testTitle: 'T', score: '1/2' };
    const type = 'test_results_published' as const;
    expect(
      await svc.notify({ userId: parentUserId, type, payload: { ...payload, studentId: ali } }),
    ).toBeNull();
    expect(
      await svc.notify({ userId: parentUserId, type, payload: { ...payload, studentId: vali } }),
    ).not.toBeNull();
    add.mockRestore();
  });

  it('haftalik hisobot faqat tanlangan kunda (3 — chorshanba)', async () => {
    const add = vi.spyOn(t.app.get(TelegramOutbox), 'enqueue').mockResolvedValue('job');
    const digest = t.app.get(ParentDigestService);
    const weekly = () =>
      db
        .select({ id: notifications.id })
        .from(notifications)
        .where(
          and(
            eq(notifications.userId, parentUserId),
            eq(notifications.type, 'weekly_parent_report'),
          ),
        );
    await digest.dispatchWeeklyDigest(7);
    expect(await weekly()).toHaveLength(0);
    await digest.dispatchWeeklyDigest(3);
    expect(await weekly()).toHaveLength(2);
    add.mockRestore();
  });
});
