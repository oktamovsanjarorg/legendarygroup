import type { GuardianCoverage, GuardianInviteResult, RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, seed } from '@lg/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TEST_ENV } from '../../test/env.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { GuardianSheetService } from './guardian-sheet.service.js';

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

describe('F-01: ota-onasiz oʻquvchilar', () => {
  it('admin: guruh boʻyicha son; ota-ona ulangach kamayadi', async () => {
    const admin = tokens.get('admin')!;
    const before = (
      await call('GET', 'students/guardian-coverage', admin)
    ).json<GuardianCoverage>();
    expect(before.withoutParent).toBe(2);
    expect(before.groups).toEqual([{ groupId, name: 'QAM-1', total: 2, withoutParent: 2 }]);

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
    expect(after.groups[0]?.withoutParent).toBe(1);
  });

  it('QR varaq: faqat ota-onasiz oʻquvchilar uchun yangi havola, PDF qaytadi', async () => {
    const sheet = t.app.get(GuardianSheetService);
    const ctx = {
      actorId: null,
      actorRole: 'admin' as const,
      ip: null,
      userAgent: null,
      requestId: null,
    };
    const user = { id: await createUserWithRole(db, 'admin'), role: 'admin' } as never;
    const built = await sheet.build(ctx, user, groupId);
    expect(built?.count).toBe(1);
    expect(built?.pdf.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('RBAC (BR yoʻq): ustoz va ota-ona uchun 403; Telegramsiz xodimga varaq 409', async () => {
    for (const role of ['teacher', 'guardian'] as const) {
      const token = role === 'teacher' ? teacherToken : tokens.get(role)!;
      expect((await call('GET', 'students/guardian-coverage', token)).statusCode).toBe(403);
      expect((await call('POST', `groups/${groupId}/guardian-sheet/send`, token)).statusCode).toBe(
        403,
      );
    }
    const noTg = await call('POST', `groups/${groupId}/guardian-sheet/send`, tokens.get('admin')!);
    expect(noTg.statusCode).toBe(409);
  });
});
