import { closeDb, createDb, type Database, notifications, users } from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NotificationsService } from '../modules/notifications/index.js';
import { type LogSmsSender, SMS_SENDER } from '../modules/sms/index.js';
import {
  createWorkerTestContext,
  waitFor,
  type WorkerTestContext,
} from '../test/worker-context.js';

/** T-314: `SMS_PROVIDER=log` — butun quvur (kanal tanlash → navbat → yuboruvchi → holat) provayder kalitisiz. */
let t: WorkerTestContext;
let db: Database;

const userWithoutTelegram = async (phone: string) =>
  (await db.insert(users).values({ fullName: 'Ota-ona', phone }).returning())[0]!.id;
const rowOf = async (id: string) =>
  (await db.select().from(notifications).where(eq(notifications.id, id)))[0]!;

beforeAll(async () => {
  t = await createWorkerTestContext([], undefined, { SMS_PROVIDER: 'log' });
  db = createDb(t.db.url, { max: 1 });
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-314 SMS kanali (log)', () => {
  it('Telegram’i yoʻq ota-onaga «darsga kelmadi» — SMS bilan, holat sent', async () => {
    const userId = await userWithoutTelegram('+998901110001');
    const id = await t.ctx.get(NotificationsService).notify({
      userId,
      type: 'attendance_absent',
      audience: 'guardian',
      payload: { studentName: 'Oʻktam', lessonDate: '2026-12-13', groupName: 'MATH-1' },
      dedupeKey: 'sms-int-1',
    });
    await waitFor(async () => (await rowOf(id!)).status === 'sent');
    expect(await rowOf(id!)).toMatchObject({ channel: 'sms', recipient: '+998901110001' });
    const sent = (t.ctx.get(SMS_SENDER) as LogSmsSender).sent.find(
      (s) => s.phone === '+998901110001',
    );
    expect(sent?.text).toContain("O'ktam");
    expect(sent!.text.length).toBeLessThanOrEqual(160);
  });

  it('SMS ga ruxsat etilmagan tur — avvalgidek NO_TELEGRAM (SMS ketmaydi)', async () => {
    const userId = await userWithoutTelegram('+998901110002');
    const id = await t.ctx.get(NotificationsService).notify({
      userId,
      type: 'announcement',
      audience: 'guardian',
      payload: { title: 'Eʼlon', body: 'Ertaga dars yoʻq' },
    });
    expect(await rowOf(id!)).toMatchObject({
      channel: 'telegram',
      status: 'failed',
      failedReason: 'NO_TELEGRAM',
    });
    const sender = t.ctx.get(SMS_SENDER) as LogSmsSender;
    expect(sender.sent.some((s) => s.phone === '+998901110002')).toBe(false);
  });
});
