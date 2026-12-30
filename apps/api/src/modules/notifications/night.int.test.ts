import type { AnnouncementItem, AnnouncementPreviewResponse } from '@lg/contracts';
import { closeDb, createDb, type Database, notifications, seed, users } from '@lg/db';
import type { Clock } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { QUEUES, QueueService } from '../../common/queue/queue.service.js';
import { dispatchEvents } from '../../test/dispatch-event.js';
import { createUserWithRole, tokenFor } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { toJobId } from '../telegram/index.js';
import { NotificationsCron } from './notifications.cron.js';
import { NotificationDeliveryService } from './notification-delivery.service.js';
import { NotificationsService } from './notifications.service.js';

let t: TestApp;
let db: Database;
let parentId: string;

const at = (s: string) => new Date(`${s}:00+05:00`);
const clockAt = (s: string) =>
  vi.spyOn(t.app.get<Clock>(CLOCK_TOKEN), 'now').mockReturnValue(at(s));
const jobOf = (key: string) => t.app.get(QueueService).queue(QUEUES.telegram).getJob(toJobId(key)!);
const row = async (id: string) =>
  (await db.select().from(notifications).where(eq(notifications.id, id)))[0]!;

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  parentId = await createUserWithRole(db, 'guardian', '+998905550101');
  await db.update(users).set({ telegramId: 424_242n }).where(eq(users.id, parentId));
});

afterAll(async () => {
  vi.restoreAllMocks();
  await closeDb(db);
  await t.close();
});

describe('31.12 → 1.01 kechasi kutayotgan xabar', () => {
  const key = `night-${Date.now()}`;
  const send = () =>
    t.app.get(NotificationsService).notify({
      userId: parentId,
      type: 'announcement',
      audience: 'staff',
      dedupeKey: key,
      payload: { title: 'Yangi yil', body: 'Bayram muborak!', night: 'defer' },
    });

  it('23:00 da — 08:00 gacha kechiktirilgan vazifa; takror chaqiruv ikkinchisini yaratmaydi', async () => {
    const clock = clockAt('2026-12-31T23:00');
    const id = (await send())!;
    expect(await send()).toBeNull();
    expect((await jobOf(key))?.delay).toBe(9 * 3_600_000);
    expect((await row(id)).payload['sendAt']).toBe(at('2027-01-01T08:00').toISOString());
    clock.mockRestore();
  });

  it('tunda «qotgan» deb yiqitilmaydi; 08:00 dan bir soat oʻtib ham ketmagan boʻlsa — yiqitiladi', async () => {
    const [found] = await db.select().from(notifications).where(eq(notifications.dedupeKey, key));
    const id = found!.id;
    const sweep = async (when: string) => {
      const clock = clockAt(when);
      await t.app.get(NotificationsCron).sweep();
      clock.mockRestore();
      return (await row(id)).status;
    };
    expect(await sweep('2027-01-01T07:59')).toBe('queued');
    expect(await sweep('2027-01-01T08:30')).toBe('queued');
    expect(await sweep('2027-01-01T09:01')).toBe('failed');
  });

  it('tunda qoʻlda qayta yuborilsa ham ertalabgacha kutadi', async () => {
    const [found] = await db.select().from(notifications).where(eq(notifications.dedupeKey, key));
    await (await jobOf(key))?.remove();
    const clock = clockAt('2027-01-01T23:00');
    await t.app.get(NotificationDeliveryService).retry(found!.id);
    expect((await row(found!.id)).payload['sendAt']).toBe(at('2027-01-02T08:00').toISOString());
    clock.mockRestore();
  });
});

describe('eʼlon tunda (Sanjar, 30.12)', () => {
  it('yuboruvchiga «ertalab 08:00 da boradi» (`deliverAt`); ota-onaniki kutadi', async () => {
    const clock = clockAt('2026-12-31T22:30');
    const directorId = await createUserWithRole(db, 'director');
    let token = await tokenFor(t, db, directorId, 'director');
    const api = (method: 'GET' | 'POST', url: string, payload?: object) =>
      t.app.inject({
        method,
        url: `/api/${url}`,
        payload,
        headers: { authorization: `Bearer ${token}` },
      });
    const morning = at('2027-01-01T08:00').toISOString();
    const preview = await api('GET', 'announcements/preview?targetType=all');
    expect(preview.json<AnnouncementPreviewResponse>().deliverAt).toBe(morning);
    const made = await api('POST', 'announcements', {
      targetType: 'all',
      title: 'Bayram',
      body: 'Ertaga dars yoʻq.',
    });
    expect(made.json<AnnouncementItem>().deliverAt).toBe(morning);
    await dispatchEvents(t, db, 'AnnouncementCreated');
    const sent = await db
      .select()
      .from(notifications)
      .where(eq(notifications.type, 'announcement'));
    for (const n of sent.filter((x) => x.title === 'Bayram'))
      expect(n.payload).toMatchObject({ night: 'defer', sendAt: morning });
    clock.mockReturnValue(at('2027-01-01T12:00'));
    token = await tokenFor(t, db, directorId, 'director');
    const day = await api('GET', 'announcements/preview?targetType=all');
    expect(day.json<AnnouncementPreviewResponse>().deliverAt).toBeNull();
    clock.mockRestore();
  });
});
