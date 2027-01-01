import type { RoleCode, StaffViewResult } from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  createDb,
  type Database,
  guardians,
  seed,
  studentGuardians,
  students,
} from '@lg/db';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

/**
 * Ko'rish rejimi (Sanjar, 2026-12-18): ega/admin o'quvchi/ota-ona ilovasini AYNAN ular
 * ko'radigandek ochadi — ko'rilayotgan foydalanuvchi nomidan qisqa token, faqat o'qish,
 * har ochilish auditda. Ustoz/ota-ona/o'quvchi — 403.
 */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let studentId = '';
let unlinkedId = '';
let studentUserId = '';

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

const open = (id: string, token: string, view = 'student') =>
  t.app.inject({
    method: 'POST',
    url: `/api/students/${id}/staff-view`,
    payload: { view },
    headers: bearer(token),
  });

const create = async (fullName: string): Promise<string> => {
  const res = await t.app.inject({
    method: 'POST',
    url: '/api/students',
    payload: { fullName },
    headers: bearer(tokens.get('admin')!),
  });
  return res.json<{ id: string }>().id;
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  studentId = await create('Koʻrish Bola');
  unlinkedId = await create('Ulanmagan Bola');
  studentUserId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId: studentUserId }).where(eq(students.id, studentId));
  const guardianUserId = await createUserWithRole(db, 'guardian');
  const [g] = await db
    .insert(guardians)
    .values({ fullName: 'Ota Ona', phone: '+998901234500', userId: guardianUserId })
    .returning();
  await db
    .insert(studentGuardians)
    .values({ studentId, guardianId: g!.id, relation: 'mother', isPrimary: true });
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe("Ko'rish rejimi — ochish", () => {
  it('admin ochadi: token, audit yozuvi (kim, kimni)', async () => {
    const res = await open(studentId, tokens.get('admin')!);
    expect(res.statusCode).toBe(200);
    const body = res.json<StaffViewResult>();
    expect(body.user.id).toBe(studentUserId);
    expect(body.user.activeRole).toBe('student');
    expect(Date.parse(body.expiresAt) - Date.now()).toBeLessThanOrEqual(30 * 60 * 1000);
    const rows = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'student.staff_view'), eq(auditLogs.entityId, studentId)));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.actorRole).toBe('admin');
    expect(rows[0]?.actorId).not.toBeNull();
    expect(JSON.stringify(rows[0]?.after)).not.toContain(body.accessToken);
  });

  it('director — ota-ona sifatida ham ochadi', async () => {
    const res = await open(studentId, tokens.get('director')!, 'guardian');
    expect(res.statusCode).toBe(200);
    expect(res.json<StaffViewResult>().user.activeRole).toBe('guardian');
  });

  it('oddiy xodim (ustoz), ota-ona, oʻquvchi — 403', async () => {
    for (const role of ['teacher', 'guardian', 'student'] as const) {
      expect((await open(studentId, tokens.get(role)!)).statusCode).toBe(403);
    }
  });

  it('Telegramga ulanmagan oʻquvchi — 409 VIEW_NOT_LINKED; notoʻgʻri koʻrinish — 400', async () => {
    const res = await open(unlinkedId, tokens.get('admin')!);
    expect(res.statusCode).toBe(409);
    expect(res.json<{ code: string }>().code).toBe('VIEW_NOT_LINKED');
    expect((await open(studentId, tokens.get('admin')!, 'director')).statusCode).toBe(400);
  });

  it("ko'rish tokeni bilan yangi ko'rish ochib bo'lmaydi", async () => {
    const view = (await open(studentId, tokens.get('admin')!)).json<StaffViewResult>();
    expect((await open(studentId, view.accessToken)).statusCode).toBe(403);
  });
});

describe("Ko'rish rejimi — o'quvchi sessiyasi, faqat o'qish", () => {
  const view = async () =>
    (await open(studentId, tokens.get('admin')!)).json<StaffViewResult>().accessToken;

  it("o'qish — o'quvchining o'z scope'i (faqat o'zi), /auth/me — o'quvchi", async () => {
    const token = await view();
    const list = await t.app.inject({
      method: 'GET',
      url: '/api/students?limit=50',
      headers: bearer(token),
    });
    expect(list.statusCode).toBe(200);
    expect(list.json<{ items: { id: string }[] }>().items.map((s) => s.id)).toEqual([studentId]);
    const me = await t.app.inject({ method: 'GET', url: '/api/auth/me', headers: bearer(token) });
    expect(me.json<{ id: string; activeRole: string }>()).toMatchObject({
      id: studentUserId,
      activeRole: 'student',
    });
  });

  it.each([
    ['POST', '/api/students'],
    ['PATCH', '/api/students/00000000-0000-4000-8000-000000000000'],
    ['POST', '/api/billing/payments'],
    ['POST', '/api/chat/threads/00000000-0000-4000-8000-000000000000/messages'],
    [
      'DELETE',
      '/api/students/00000000-0000-4000-8000-000000000000/guardians/00000000-0000-4000-8000-000000000001',
    ],
  ])('%s %s — 403 VIEW_READ_ONLY', async (method, url) => {
    const res = await t.app.inject({
      method: method as 'POST',
      url,
      payload: {},
      headers: bearer(await view()),
    });
    expect(res.statusCode).toBe(403);
    expect(res.json<{ code: string }>().code).toBe('VIEW_READ_ONLY');
  });

  it("xodim ruxsati olib tashlansa — token darhol o'ladi", async () => {
    const adminId = await createUserWithRole(db, 'admin');
    const token = (
      await open(studentId, await tokenFor(t, db, adminId, 'admin'))
    ).json<StaffViewResult>().accessToken;
    const ok = () => t.app.inject({ method: 'GET', url: '/api/auth/me', headers: bearer(token) });
    expect((await ok()).statusCode).toBe(200);
    await db.execute(
      sql`update users set permissions_version = permissions_version + 1 where id = ${adminId}`,
    );
    expect((await ok()).statusCode).toBe(401);
  });
});
