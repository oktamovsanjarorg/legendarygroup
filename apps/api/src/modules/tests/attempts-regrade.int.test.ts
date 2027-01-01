import type { RoleCode } from '@lg/contracts';
import {
  closeDb,
  auditLogs,
  notifications,
  outboxEvents,
  testResults,
  createDb,
  type Database,
  seed,
  studentGuardians,
  students,
  testAttempts,
} from '@lg/db';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { linkParentOnBot } from '../../test/parent-link.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { attachPaper } from '../../test/test-paper.js';
import type { EventPayloads } from '@lg/contracts';
import { EventHandlers } from '../outbox/index.js';
import { TestResultsNotifier } from './test-results-notifier.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let admin: string;
let teacher: string;
let pupil: string;
let groupId: string;

type Method = 'GET' | 'POST' | 'PUT';
const call = (method: Method, url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;

/** Ochilgan 5 savollik test, kalit `abcda`. */
async function openTest(settings: object = { timeLimitMin: 30 }, open = true): Promise<string> {
  const id = idOf(
    await call('POST', 'tests/online', teacher, {
      groupId,
      title: 'Mock',
      date: '2026-12-13',
      questionCount: 5,
      settings,
    }),
  );
  await call('PUT', `tests/${id}/key`, teacher, { text: 'abcda' });
  await attachPaper(db, id);
  if (open) expect((await call('POST', `tests/${id}/open`, teacher)).statusCode).toBe(201);
  return id;
}

async function studentUser(fullName: string, phone: string, enroll: boolean): Promise<string> {
  const studentId = idOf(await call('POST', 'students', admin, { fullName, phone }));
  if (enroll)
    await call('POST', 'enrollments', admin, { studentId, groupId, startDate: '2026-11-01' });
  const userId = await createUserWithRole(db, 'student');
  await db.update(students).set({ userId }).where(eq(students.id, studentId));
  return tokenFor(t, db, userId, 'student');
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  admin = tokens.get('admin')!;
  const teacherId = await createUserWithRole(db, 'teacher');
  teacher = await tokenFor(t, db, teacherId, 'teacher');
  const courseId = idOf(
    await call('POST', 'courses', admin, {
      name: 'Fizika',
      defaultMonthlyPrice: '500000',
      lessonDurationMin: 90,
    }),
  );
  const roomId = idOf(await call('POST', 'rooms', admin, { name: 'Xona 9', capacity: 20 }));
  groupId = idOf(
    await call('POST', 'groups', admin, {
      courseId,
      roomId,
      name: 'PHYS-REGRADE-01',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
  pupil = await studentUser('Test Oʻquvchi', '+998931230201', true);
  // Boshqa guruhdagi (yozilmagan) oʻquvchi: xabar olmasligi kerak
  await studentUser('Begona Oʻquvchi', '+998931230202', false);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

/** Kalit o'zgargach chiqqan eventlarni iste'molchiga uzatadi (outbox worker o'rniga). */
async function deliverKeyChanged(testId: string) {
  const rows = await db
    .select()
    .from(outboxEvents)
    .where(
      and(
        eq(outboxEvents.type, 'OnlineTestKeyChanged'),
        sql`${outboxEvents.payload} ->> 'testId' = ${testId}`,
      ),
    );
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows)
    await t.app.get(EventHandlers).dispatch({
      eventId: row.id,
      type: 'OnlineTestKeyChanged',
      payload: row.payload as EventPayloads['OnlineTestKeyChanged'],
      occurredAt: new Date().toISOString(),
    });
}

/** O'quvchi `abcdd` javob berib topshiradi (kalit `abcda` → 4 ball). */
async function submitted(): Promise<string> {
  const id = await openTest();
  await call('POST', `tests/${id}/attempt`, pupil);
  await call('PUT', `tests/${id}/attempt/answers`, pupil, {
    clientSeq: 1,
    answers: { '1': 'a', '2': 'b', '3': 'c', '4': 'd', '5': 'd' },
  });
  expect((await call('POST', `tests/${id}/attempt/submit`, pupil, {})).statusCode).toBe(201);
  return id;
}
const result = async (testId: string) =>
  (await db.select().from(testResults).where(eq(testResults.testId, testId)))[0];
const regradeAudits = async (testId: string) => {
  const [a] = await db.select().from(testAttempts).where(eq(testAttempts.testId, testId));
  return db
    .select()
    .from(auditLogs)
    .where(and(eq(auditLogs.action, 'test.attempt.regrade'), eq(auditLogs.entityId, a!.id)));
};
const changedSent = (testId: string) =>
  db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.type, 'test_result_changed'),
        sql`${notifications.dedupeKey} like ${`%${testId}%`}`,
      ),
    );

describe('T-277 qayta baholash (BR-46)', () => {
  it('kalit tuzatilsa: natija yangilanadi (versiya +1), eski ball auditda; takroriy event — oʻzgarishsiz', async () => {
    const id = await submitted();
    expect((await result(id))?.score).toBe(4);
    expect((await call('PUT', `tests/${id}/key`, teacher, { text: 'abcdd' })).statusCode).toBe(200);
    await deliverKeyChanged(id);
    await deliverKeyChanged(id);
    const r = await result(id);
    expect(r?.score).toBe(5);
    expect(r?.version).toBe(2);
    const audits = await regradeAudits(id);
    expect(audits).toHaveLength(1);
    expect(audits[0]?.before).toMatchObject({ score: 4 });
    expect(audits[0]?.after).toMatchObject({ score: 5, keyVersion: 2 });
    // E'lon qilinmagan test: xabar yo'q (natija hali hech kimga e'lon qilinmagan)
    expect(await changedSent(id)).toHaveLength(0);
  });

  it('BR-52: ota-onasi ulanmagan oʻquvchiga ball xabari bormaydi', async () => {
    const id = await submitted();
    expect((await call('POST', `tests/${id}/publish`, teacher)).statusCode).toBe(201);
    expect((await call('POST', `tests/${id}/questions/5/void`, teacher)).statusCode).toBe(201);
    await deliverKeyChanged(id);
    expect((await result(id))?.score).toBe(5);
    expect(await changedSent(id)).toHaveLength(0);
  });

  it("savol bekor qilinsa (void) — hammaga to'liq ball; e'lon qilingan testda o'zgarganga xabar", async () => {
    const id = await submitted();
    await linkParentOnBot(db, (await result(id))!.studentId);
    expect((await call('POST', `tests/${id}/publish`, teacher)).statusCode).toBe(201);
    const res = await call('POST', `tests/${id}/questions/5/void`, teacher);
    expect(res.statusCode).toBe(201);
    const key = await call('GET', `tests/${id}/key`, teacher);
    expect(key.json<{ answers: unknown[] }>().answers[4]).toEqual({ t: 'void' });
    await deliverKeyChanged(id);
    expect((await result(id))?.score).toBe(5);
    const sent = await changedSent(id);
    // Oʻquvchining oʻzi va ulangan ota-onasi
    expect(sent).toHaveLength(2);
    expect(sent[0]?.body).toContain('4 → 5 ball');
  });

  it('T-580: «Xabar oladi» oʻchirilgan ota-onaga ball xabari bormaydi, oʻquvchiga boradi', async () => {
    const id = await submitted();
    const { studentId } = (await result(id))!;
    const mute = (notify: boolean) =>
      db.update(studentGuardians).set({ notify }).where(eq(studentGuardians.studentId, studentId));
    await mute(false);
    try {
      await call('POST', `tests/${id}/publish`, teacher);
      await call('POST', `tests/${id}/questions/5/void`, teacher);
      await deliverKeyChanged(id);
      expect(await changedSent(id)).toHaveLength(1);
    } finally {
      await mute(true);
    }
  });

  it('T-634: arxivdagi oʻquvchining oilasiga ball xabari bormaydi', async () => {
    const id = await submitted();
    const { studentId } = (await result(id))!;
    const archive = (archivedAt: Date | null) =>
      db.update(students).set({ archivedAt }).where(eq(students.id, studentId));
    await call('POST', `tests/${id}/publish`, teacher);
    await call('POST', `tests/${id}/questions/5/void`, teacher);
    await archive(new Date());
    try {
      await deliverKeyChanged(id);
      expect(await changedSent(id)).toHaveLength(0);
      expect(await t.app.get(TestResultsNotifier).notifyParents(id)).toBe(0);
    } finally {
      await archive(null);
    }
    // Nazorat: arxivda boʻlmasa — boradi
    expect(await t.app.get(TestResultsNotifier).notifyParents(id)).toBeGreaterThan(0);
  });

  it("ball o'zgarmasa: test_results versiyasi oshmaydi, audit va xabar yo'q; noto'g'ri savol raqami 400", async () => {
    const id = await submitted();
    await call('POST', `tests/${id}/publish`, teacher);
    // 1-savol kaliti boshqa harfga: o'quvchi 'a' degan edi → endi xato, lekin 5-savol to'g'rilandi: 4 → 4
    expect((await call('PUT', `tests/${id}/key`, teacher, { text: 'bbcdd' })).statusCode).toBe(200);
    await deliverKeyChanged(id);
    const r = await result(id);
    expect(r?.score).toBe(4);
    expect(r?.version).toBe(1);
    expect(await regradeAudits(id)).toHaveLength(0);
    expect(await changedSent(id)).toHaveLength(0);
    expect((await call('POST', `tests/${id}/questions/9/void`, teacher)).statusCode).toBe(400);
  });
});

describe('T-535: topshirish bilan birga kelgan javoblar', () => {
  it('BR-45: saqlanadi — oʻquvchi ularni koʻradi va kalit tuzatilganda ball shulardan sanaladi', async () => {
    const id = await openTest();
    await call('POST', `tests/${id}/attempt`, pupil);
    const answers = { '1': 'a', '2': 'b', '3': 'c', '4': 'd', '5': 'd' };
    await call('POST', `tests/${id}/attempt/submit`, pupil, { clientSeq: 1, answers });
    const [row] = await db.select().from(testAttempts).where(eq(testAttempts.testId, id));
    expect(row?.answers).toEqual(answers);
    expect((await call('PUT', `tests/${id}/key`, teacher, { text: 'abcdd' })).statusCode).toBe(200);
    await deliverKeyChanged(id);
    expect((await result(id))?.score).toBe(5);
  });
});
