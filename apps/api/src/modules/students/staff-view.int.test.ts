import type { RoleCode } from '@lg/contracts';
import { auditLogs, closeDb, createDb, type Database, seed } from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

/**
 * Xodim o'quvchi/ota-ona panelini ko'rish rejimida ochadi (Sanjar, 2026-12-15): faqat xodim,
 * scope bilan (ustoz — faqat o'z guruhlari, begona — 404), har ochilish auditga yoziladi.
 */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let studentId = '';

const open = (id: string, token: string, view = 'guardian') =>
  t.app.inject({
    method: 'POST',
    url: `/api/students/${id}/staff-view`,
    payload: { view },
    headers: { authorization: `Bearer ${token}` },
  });

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const res = await t.app.inject({
    method: 'POST',
    url: '/api/students',
    payload: { fullName: 'Koʻrish Bola' },
    headers: { authorization: `Bearer ${tokens.get('admin')!}` },
  });
  studentId = res.json<{ id: string }>().id;
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe("Xodim → o'quvchi/ota-ona ko'rinishi", () => {
  it('admin ochadi — 200 va audit yozuvi', async () => {
    const res = await open(studentId, tokens.get('admin')!);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ id: studentId, view: 'guardian' });
    const rows = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'student.staff_view'), eq(auditLogs.entityId, studentId)));
    expect(rows).toHaveLength(1);
  });

  it("ustoz — o'z guruhida bo'lmagan o'quvchi: 404", async () => {
    const teacher = await createUserWithRole(db, 'teacher');
    const res = await open(studentId, await tokenFor(t, db, teacher, 'teacher'), 'student');
    expect(res.statusCode).toBe(404);
  });

  it('ota-ona — 403; notoʻgʻri koʻrinish — 400', async () => {
    const guardian = tokens.get('guardian');
    if (guardian) expect([403, 404]).toContain((await open(studentId, guardian)).statusCode);
    expect((await open(studentId, tokens.get('admin')!, 'director')).statusCode).toBe(400);
  });
});
