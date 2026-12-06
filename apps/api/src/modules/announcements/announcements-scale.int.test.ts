import {
  announcementRecipients,
  closeDb,
  createDb,
  type Database,
  notifications,
  seed,
} from '@lg/db';
import { count, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dispatchEvents } from '../../test/dispatch-event.js';
import { createUserWithRole } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { AnnouncementsService } from './announcements.service.js';

/** T-504: «1000 ota-onaga eʼlon» — yaratish tez, tarqatish navbatga, qayta ishga tushsa takror yoʻq. */
const GUARDIANS = 1000;
const CREATE_BUDGET_MS = 5_000;
const DISPATCH_BUDGET_MS = 60_000;

let t: TestApp;
let db: Database;
let directorId: string;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  directorId = await createUserWithRole(db, 'director', '+998900000504');
  await db.execute(sql`
    WITH s AS (
      INSERT INTO students (id, full_name, search_name)
      SELECT uuidv7(), 'Yuklama ' || i, 'yuklama ' || i FROM generate_series(1, ${GUARDIANS}) i
      RETURNING id, code
    ), u AS (
      INSERT INTO users (id, full_name, phone, telegram_id)
      SELECT uuidv7(), 'Ota ' || s.code, '+99891' || lpad(s.code::text, 7, '0'), 7000000000 + s.code
      FROM s RETURNING id, phone
    ), g AS (
      INSERT INTO guardians (id, user_id, full_name, phone)
      SELECT uuidv7(), u.id, 'Ota', u.phone FROM u RETURNING id, phone
    )
    INSERT INTO student_guardians (student_id, guardian_id, relation, is_primary)
    SELECT s.id, g.id, 'father', true
    FROM s JOIN g ON g.phone = '+99891' || lpad(s.code::text, 7, '0')`);
}, 120_000);

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-504: eʼlon 1000 ota-onaga', () => {
  it('yaratish va tarqatish chegarada; qayta tarqatish takrorlamaydi', async () => {
    const svc = t.app.get(AnnouncementsService);
    const actor = { id: directorId, role: 'director' as const, pv: 1, sessionId: null };
    let started = performance.now();
    const ann = await svc.createAndSend(actor, {
      title: 'Yuklama',
      body: 'Sinov eʼloni',
      targetType: 'all',
    });
    const created = performance.now() - started;

    started = performance.now();
    await dispatchEvents(t, db, 'AnnouncementCreated');
    const dispatched = performance.now() - started;
    console.info(
      `[T-504] eʼlon ${GUARDIANS}: yaratish ${Math.round(created)} ms, tarqatish ${Math.round(dispatched)} ms`,
    );

    expect(created).toBeLessThan(CREATE_BUDGET_MS);
    expect(dispatched).toBeLessThan(DISPATCH_BUDGET_MS);
    const sent = async () =>
      (
        await db
          .select({ n: count() })
          .from(notifications)
          .where(eq(notifications.type, 'announcement'))
      )[0]!.n;
    expect(await sent()).toBe(GUARDIANS);
    const linked = await db
      .select({ n: count() })
      .from(announcementRecipients)
      .where(eq(announcementRecipients.announcementId, ann.id));
    expect(linked[0]!.n).toBe(GUARDIANS);

    await dispatchEvents(t, db, 'AnnouncementCreated');
    expect(await sent()).toBe(GUARDIANS);
  }, 180_000);
});
