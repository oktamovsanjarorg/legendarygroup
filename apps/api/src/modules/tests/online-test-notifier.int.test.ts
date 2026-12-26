import type { RoleCode } from '@lg/contracts';
import {
  closeDb,
  notifications,
  outboxEvents,
  createDb,
  type Database,
  seed,
  students,
  testAttempts,
  tests,
} from '@lg/db';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { attachPaper } from '../../test/test-paper.js';
import type { EventPayloads } from '@lg/contracts';
import { EventHandlers } from '../outbox/index.js';
import { OnlineTestNotifier } from './online-test-notifier.js';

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
      name: 'PHYS-NOTIFY-01',
      maxStudents: 15,
      startDate: '2026-11-01',
      monthlyPrice: '500000',
      teachers: [{ teacherId, role: 'main' }],
    }),
  );
  pupil = await studentUser('Test Oʻquvchi', '+998931230101', true);
  // Boshqa guruhdagi (yozilmagan) oʻquvchi: xabar olmasligi kerak
  await studentUser('Begona Oʻquvchi', '+998931230102', false);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

const sentTo = async (type: 'online_test_opened' | 'online_test_reminder', key: string) =>
  db
    .select()
    .from(notifications)
    .where(and(eq(notifications.type, type), sql`${notifications.dedupeKey} like ${`%${key}%`}`));

/** Test ochilganda chiqqan OnlineTestOpened eventini iste'molchiga uzatadi (outbox worker o'rniga). */
async function deliverOpened(testId: string) {
  const [row] = await db
    .select()
    .from(outboxEvents)
    .where(
      and(
        eq(outboxEvents.type, 'OnlineTestOpened'),
        sql`${outboxEvents.payload} ->> 'testId' = ${testId}`,
      ),
    );
  expect(row).toBeDefined();
  await t.app.get(EventHandlers).dispatch({
    eventId: row!.id,
    type: 'OnlineTestOpened',
    payload: row!.payload as EventPayloads['OnlineTestOpened'],
    occurredAt: new Date().toISOString(),
  });
}

describe('T-276 onlayn test xabarlari', () => {
  it('ochilganda: guruhdagi oʻquvchiga muddat bilan, boshqa guruhdagiga yoʻq; event takrorlansa ikkinchi xabar yoʻq', async () => {
    const closesAt = new Date(Date.now() + 3 * 3600_000).toISOString();
    const id = await openTest({ timeLimitMin: 40, closesAt });
    await deliverOpened(id);
    await deliverOpened(id);
    const sent = await sentTo('online_test_opened', id);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.title).toBe('Yangi test: Mock');
    expect(sent[0]?.body).toContain('Topshirish muddati:');
    expect(sent[0]?.body).toContain('Vaqt: 40 daqiqa');
  });

  it('eslatma: muddatga 1 soatdan kam qolganda faqat topshirmaganga, bir marta; uzoq muddatli testga hali yoʻq', async () => {
    const soon = await openTest({ closesAt: new Date(Date.now() + 30 * 60_000).toISOString() });
    const later = await openTest({ closesAt: new Date(Date.now() + 5 * 3600_000).toISOString() });
    const notifier = t.app.get(OnlineTestNotifier);
    await notifier.remind();
    await notifier.remind();
    expect(await sentTo('online_test_reminder', soon)).toHaveLength(1);
    expect(await sentTo('online_test_reminder', later)).toHaveLength(0);

    // Topshirgan oʻquvchiga eslatma bormaydi
    const done = await openTest({ closesAt: new Date(Date.now() + 20 * 60_000).toISOString() });
    await call('POST', `tests/${done}/attempt`, pupil);
    expect((await call('POST', `tests/${done}/attempt/submit`, pupil, {})).statusCode).toBe(201);
    await notifier.remind();
    expect(await sentTo('online_test_reminder', done)).toHaveLength(0);
  });

  it("natija ota-onaga: topshirilgan onlayn test e'lon qilinsa TestResultsPublished chiqadi (T-302 oqimi)", async () => {
    const id = await openTest();
    await call('POST', `tests/${id}/attempt`, pupil);
    await call('POST', `tests/${id}/attempt/submit`, pupil, {});
    expect((await call('POST', `tests/${id}/publish`, teacher)).statusCode).toBe(201);
    const [row] = await db
      .select()
      .from(outboxEvents)
      .where(
        and(
          eq(outboxEvents.type, 'TestResultsPublished'),
          sql`${outboxEvents.payload} ->> 'testId' = ${id}`,
        ),
      );
    expect(row).toBeDefined();
    const [test] = await db.select().from(tests).where(eq(tests.id, id));
    expect(test?.status).toBe('published');
    expect(await db.select().from(testAttempts).where(eq(testAttempts.testId, id))).toHaveLength(1);
  });
});
