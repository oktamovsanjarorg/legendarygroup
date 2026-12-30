import type { GuardianCoverage, GuardianInviteResult, RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, notifications, seed, students, users } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TEST_ENV } from '../../test/env.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let teacherToken: string;
let groupId: string;
let linkedId: string;
let lonelyId: string;
const tg = BigInt(Date.now()) * 10n + 7n;

const call = (method: 'GET' | 'POST', url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const admin = tokens.get('admin')!;
  const teacherId = await createUserWithRole(db, 'teacher');
  teacherToken = await tokenFor(t, db, teacherId, 'teacher');
  const courseId = idOf(
    await call('POST', 'courses', admin, {
      name: 'Qamrov',
      defaultMonthlyPrice: '1',
      lessonDurationMin: 60,
    }),
  );
  const roomId = idOf(await call('POST', 'rooms', admin, { name: 'Xona Q', capacity: 10 }));
  groupId = idOf(
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'QAM-1',
      maxStudents: 10,
      startDate: '2026-11-01',
      monthlyPrice: '1',
      gradingConfig: { scale: '0_5', kinds: ['homework'] },
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
  linkedId = idOf(
    await call('POST', 'students', admin, { fullName: 'Ulangan Bola', phone: '+998932330001' }),
  );
  lonelyId = idOf(
    await call('POST', 'students', admin, { fullName: 'Yolgiz Bola', phone: '+998932330002' }),
  );
  for (const studentId of [linkedId, lonelyId])
    await call('POST', 'enrollments', admin, { studentId, groupId, startDate: '2026-11-01' });
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('F-01: ota-onasi botda yoʻq', () => {
  it('admin: guruh boʻyicha son; ota-ona ulangach kamayadi', async () => {
    const admin = tokens.get('admin')!;
    const before = (
      await call('GET', 'students/guardian-coverage', admin)
    ).json<GuardianCoverage>();
    expect(before.withoutParent).toBe(2);
    expect(before.groups).toEqual([{ groupId, name: 'QAM-1', offBot: 2 }]);
    expect(before.onBot).toEqual({ count: 0, ready: 0, lastSentAt: null });

    const inv = (
      await call('POST', `students/${linkedId}/guardian-invite`, admin)
    ).json<GuardianInviteResult>();
    const token = new URL(inv.url).searchParams.get('start')!.slice(3);
    const accepted = await t.app.inject({
      method: 'POST',
      url: '/internal/guardian-invite/accept',
      headers: { 'x-internal-token': TEST_ENV.INTERNAL_API_TOKEN },
      payload: { token, phone: '+998932330099', fullName: 'Ota', telegramId: String(tg) },
    });
    expect(accepted.json<{ result: string }>().result).toBe('linked');

    const after = (await call('GET', 'students/guardian-coverage', admin)).json<GuardianCoverage>();
    expect(after.withoutParent).toBe(1);
    expect(after.groups[0]?.offBot).toBe(1);
  });

  it('botdagi oʻquvchidan ota-onasini soʻrash: bir marta, 3 kun ichida takrorlanmaydi', async () => {
    const admin = tokens.get('admin')!;
    const userId = await createUserWithRole(db, 'student');
    await db
      .update(users)
      .set({ telegramId: tg + 1n })
      .where(eq(users.id, userId));
    await db.update(students).set({ userId }).where(eq(students.id, lonelyId));

    const get = async () =>
      (await call('GET', 'students/guardian-coverage', admin)).json<GuardianCoverage>();
    const before = await get();
    expect([before.onBot.count, before.onBot.ready, before.offBot]).toEqual([1, 1, 0]);
    const send = () => call('POST', 'students/guardian-coverage/remind', admin);
    expect((await send()).json()).toEqual({ count: 1 });
    expect((await send()).json()).toEqual({ count: 0 });
    const after = await get();
    expect([after.onBot.ready, after.onBot.lastSentAt !== null]).toEqual([0, true]);
    const rows = await db.select().from(notifications).where(eq(notifications.userId, userId));
    expect(rows.map((r) => r.type)).toEqual(['parent_invite']);
    expect(rows[0]?.payload).toMatchObject({ actions: [[{ data: 'inv:me' }]] });

    const list = await call('GET', `groups/${groupId}/parent-connect`, admin);
    expect(list.json()).toEqual([
      { studentId: linkedId, fullName: 'Ulangan Bola', onBot: false, parentOnBot: true },
      { studentId: lonelyId, fullName: 'Yolgiz Bola', onBot: true, parentOnBot: false },
    ]);
  });

  it('RBAC (BR yoʻq): ustoz va ota-ona uchun 403', async () => {
    for (const role of ['teacher', 'guardian'] as const) {
      const token = role === 'teacher' ? teacherToken : tokens.get(role)!;
      for (const [method, url] of [
        ['GET', 'students/guardian-coverage'],
        ['POST', 'students/guardian-coverage/remind'],
        ['GET', `groups/${groupId}/parent-connect`],
      ] as const)
        expect((await call(method, url, token)).statusCode).toBe(403);
    }
  });
});
