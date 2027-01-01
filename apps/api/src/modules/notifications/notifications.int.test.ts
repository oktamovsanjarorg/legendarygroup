import {
  DEFAULT_BRANCH_ID,
  type EventPayloads,
  type RoleCode,
  type UndeliveredNotificationItem,
} from '@lg/contracts';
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
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { EventHandlers, OutboxService } from '../outbox/index.js';
import { TelegramOutbox } from '../telegram/index.js';
import { NotificationsCron } from './notifications.cron.js';
import { NotificationsRepository } from './notifications.repository.js';
import { NotificationsService } from './notifications.service.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let directorToken: string;
let parentToken: string;
let parentUserId: string;

const call = (method: 'GET' | 'POST' | 'PATCH', url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);

  directorToken = tokens.get('director')!;
  parentUserId = await createUserWithRole(db, 'guardian', '+998905554433');
  parentToken = await tokenFor(t, db, parentUserId, 'guardian');

  // Telegram ID qo'shamiz
  await db.update(users).set({ telegramId: 987654321n }).where(eq(users.id, parentUserId));

  // Bitta yetib bormagan (failed) bildirishnoma yaratamiz
  await db.insert(notifications).values({
    branchId: DEFAULT_BRANCH_ID,
    userId: parentUserId,
    type: 'attendance_absent',
    recipient: '987654321',
    title: 'Darsga kelmadi',
    body: 'Test xabari',
    status: 'failed',
    failedReason: '429 Too Many Requests',
    attempts: 3,
  });
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-109: Bildirishnomalar moduli (FR-RPT-6)', () => {
  it('AC T-109: notify API orqali xabar yaratiladi va navbatga qoʻyiladi', async () => {
    const service = t.app.get(NotificationsService);
    const result = await service.notify({
      userId: parentUserId,
      type: 'attendance_absent',
      audience: 'guardian',
      payload: { studentName: 'Test Oʻquvchi', groupName: 'Fizika', date: '2026-11-13' },
    });

    expect(result).toBeDefined();
  });

  it('FR-RPT-6, W-22: Yetib bormagan xabarlar roʻyxati va qayta yuborish (retry)', async () => {
    const forbiddenRes = await call('GET', 'notifications/undelivered', parentToken);
    expect(forbiddenRes.statusCode).toBe(403);

    const allowedRes = await call('GET', 'notifications/undelivered', directorToken);
    expect(allowedRes.statusCode).toBe(200);

    const items = allowedRes.json() as UndeliveredNotificationItem[];
    expect(items.length).toBeGreaterThanOrEqual(1);

    const failedItem = items[0]!;
    expect(failedItem.status).toBe('failed');
    expect(failedItem.phone).toMatch(/^\+998/);
    expect(new Date(failedItem.createdAt).toISOString()).toBe(failedItem.createdAt);
    // FR-RPT-6: Admin'ga ham ko'rsatiladi.
    const adminToken = await tokenFor(
      t,
      db,
      await createUserWithRole(db, 'admin', '+998905550099'),
      'admin',
    );
    expect((await call('GET', 'notifications/undelivered', adminToken)).statusCode).toBe(200);

    // Qayta yuborish (retry)
    const retryRes = await call(
      'POST',
      `notifications/undelivered/${failedItem.id}/retry`,
      directorToken,
    );
    expect(retryRes.statusCode).toBe(201);
  });
});

describe('T-109, W-22: yetkazish holati — haqiqiy holatlar', () => {
  const statusOf = async (id: string) =>
    (await db.select().from(notifications).where(eq(notifications.id, id)))[0];
  const events = () => t.app.get(EventHandlers);
  const dispatch = async <T extends 'TelegramChatBlocked' | 'TelegramSendFailed'>(
    type: T,
    payload: EventPayloads[T],
  ) => {
    const eventId = await t.app.get(OutboxService).publish(type, payload);
    await events().dispatch({ eventId, type, payload, occurredAt: new Date().toISOString() });
  };

  it('bug: Telegram bogʻlanmagan foydalanuvchi — xabar "queued" emas, "failed"/NO_TELEGRAM', async () => {
    const noTg = await createUserWithRole(db, 'guardian', '+998905550001');
    const id = await t.app.get(NotificationsService).notify({
      userId: noTg,
      type: 'attendance_absent',
      audience: 'guardian',
      payload: { studentName: 'A', groupName: 'B', date: '2026-11-15' },
    });
    const row = await statusOf(id!);
    expect([row?.status, row?.failedReason]).toEqual(['failed', 'NO_TELEGRAM']);
    // Telegram yoʻq — qayta yuborish maʼnosiz (409), holat oʻzgarmaydi.
    const res = await call('POST', `notifications/undelivered/${id}/retry`, directorToken);
    expect(res.json<{ code: string }>().code).toBe('NO_TELEGRAM');
  });

  it('bug: TelegramChatBlocked → "blocked"; TelegramSendFailed → "failed"', async () => {
    const service = t.app.get(NotificationsService);
    const payload = { studentName: 'A', groupName: 'B', date: '2026-11-15' };
    await service.notify({
      userId: parentUserId,
      type: 'attendance_absent',
      audience: 'guardian',
      payload,
      dedupeKey: 'w22-a',
    });
    const [row] = await db.select().from(notifications).where(eq(notifications.dedupeKey, 'w22-a'));
    await dispatch('TelegramChatBlocked', { chatId: '987654321', description: 'Forbidden' });
    expect((await statusOf(row!.id))?.status).toBe('blocked');

    await db.update(notifications).set({ status: 'queued' }).where(eq(notifications.id, row!.id));
    await dispatch('TelegramSendFailed', { notificationId: row!.id, error: 'Telegram 400' });
    const failed = await statusOf(row!.id);
    expect([failed?.status, failed?.failedReason]).toEqual(['failed', 'Telegram 400']);
  });

  it('retry: faqat failed/blocked — navbatdagi xabar 409 NOT_RETRYABLE', async () => {
    const [q] = await db
      .insert(notifications)
      .values({
        branchId: DEFAULT_BRANCH_ID,
        userId: parentUserId,
        type: 'announcement',
        recipient: '987654321',
        body: 'x',
        status: 'queued',
      })
      .returning();
    const res = await call('POST', `notifications/undelivered/${q!.id}/retry`, directorToken);
    expect(res.json<{ code: string }>().code).toBe('NOT_RETRYABLE');
  });

  it('T-634: navbat uzilgan paytdagi xabar hodisa qayta ishlanganda ketadi; ketgani takrorlanmaydi', async () => {
    const service = t.app.get(NotificationsService);
    const send = () =>
      service.notify({
        userId: parentUserId,
        type: 'attendance_absent',
        audience: 'guardian',
        payload: { studentName: 'A', groupName: 'B', date: '2026-11-16' },
        dedupeKey: 't634-redis',
      });
    const outbox = vi.spyOn(t.app.get(TelegramOutbox), 'enqueue');
    outbox.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    await expect(send()).rejects.toThrow('ECONNREFUSED');
    outbox.mockResolvedValue('job').mockClear();
    const id = await send();
    expect(id).not.toBeNull();
    expect((await statusOf(id!))?.status).toBe('queued');
    expect(await send()).toBeNull();
    expect(outbox).toHaveBeenCalledTimes(1);
    outbox.mockRestore();
  });

  it('B-03: 1 soatdan eski `queued` — `failed` (STALE_QUEUED); yangisi tegilmaydi; kech yetsa `sent`', async () => {
    const mk = (recipient: string, createdAt: Date) =>
      db
        .insert(notifications)
        .values({
          branchId: DEFAULT_BRANCH_ID,
          userId: parentUserId,
          type: 'announcement',
          recipient,
          body: 'e`lon',
          status: 'queued',
          createdAt,
        })
        .returning();
    const [old] = await mk('b03-old', new Date(Date.now() - 2 * 3_600_000));
    const [fresh] = await mk('b03-new', new Date());
    expect(await t.app.get(NotificationsCron).sweep()).toBeGreaterThanOrEqual(1);
    expect(await t.app.get(NotificationsCron).sweep()).toBe(0);
    const o = await statusOf(old!.id);
    expect([o?.status, o?.failedReason]).toEqual(['failed', 'STALE_QUEUED']);
    expect((await statusOf(fresh!.id))?.status).toBe('queued');
    await t.app.get(NotificationsRepository).markSent(old!.id, new Date());
    expect((await statusOf(old!.id))?.status).toBe('sent');
  });

  it('matnda `_`, `*`, `<` boʻlsa ham xabar Telegram rad etmaydigan koʻrinishda navbatga tushadi', async () => {
    const add = vi.spyOn(t.app.get(TelegramOutbox), 'enqueue').mockResolvedValue('job');
    await t.app.get(NotificationsService).notify({
      userId: parentUserId,
      type: 'announcement',
      audience: 'guardian',
      payload: { title: 'Dars_vaqti', body: '5 < 7 * ok' },
    });
    expect(add.mock.calls[0]?.[0].payload).toEqual({
      text: '<b>Dars_vaqti</b>\n\n5 &lt; 7 * ok',
      parse_mode: 'HTML',
      // Q-99: har xabar ostida Mini App tugmasi.
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Ilovani ochish', web_app: { url: 'https://app.test.lg/app/' } }],
        ],
      },
    });
    add.mockRestore();
  });

  it('T-262: ota-ona xabari ostida ish tugmasi — «Toʻlash» va kerakli ekranga deep link', async () => {
    const add = vi.spyOn(t.app.get(TelegramOutbox), 'enqueue').mockResolvedValue('job');
    const sid = '01a2b3c4-0000-7000-8000-000000000001';
    await t.app.get(NotificationsService).notify({
      userId: parentUserId,
      type: 'billing_reminder',
      audience: 'guardian',
      payload: { studentId: sid, studentName: 'Ali', amount: '100 000' },
    });
    const markup = (add.mock.calls[0]?.[0].payload as { reply_markup: unknown }).reply_markup;
    expect(markup).toEqual({
      inline_keyboard: [
        [{ text: 'Toʻlash', web_app: { url: `https://app.test.lg/app/?startapp=pay_${sid}` } }],
      ],
    });
    add.mockRestore();
  });

  it('T-581: `caption`li fayl — bitta xabar: rasm yoki hujjat, tagida yozuv', async () => {
    const add = vi.spyOn(t.app.get(TelegramOutbox), 'enqueue').mockResolvedValue('job');
    for (const fileType of ['image', 'document'])
      await t.app.get(NotificationsService).notify({
        userId: parentUserId,
        type: 'report_file',
        payload: { title: 'QR: 9-A', body: '', caption: 'QR: 9-A', fileId: 'f1', fileType },
      });
    expect(add.mock.calls.map((c) => [c[0].method, c[0].payload])).toEqual([
      ['sendPhoto', { caption: 'QR: 9-A' }],
      ['sendDocument', { caption: 'QR: 9-A' }],
    ]);
    add.mockRestore();
  });
});

describe('Xabar bormayapti: keyin yetgan xabar va qabul qiluvchi (FR-RPT-6)', () => {
  const list = async () =>
    (await call('GET', 'notifications/undelivered', directorToken)).json<
      UndeliveredNotificationItem[]
    >();
  const add = (userId: string, status: 'failed' | 'blocked' | 'sent', day: string) =>
    db
      .insert(notifications)
      .values({
        branchId: DEFAULT_BRANCH_ID,
        userId,
        type: 'announcement',
        recipient: '1',
        body: 'x',
        status,
        createdAt: new Date(`${day}T06:00:00Z`),
        sentAt: status === 'sent' ? new Date(`${day}T06:00:05Z`) : null,
      })
      .returning({ id: notifications.id })
      .then((r) => r[0]!.id);

  it('keyinroq boshqa xabar yetgan — roʻyxatda yoʻq, yozuv bazada qoladi', async () => {
    const userId = await createUserWithRole(db, 'guardian', '+998905550301');
    const before = await add(userId, 'sent', '2026-11-01');
    const old = await add(userId, 'blocked', '2026-11-02');
    expect((await list()).map((x) => x.id)).toContain(old);
    await add(userId, 'sent', '2026-11-03');
    const fresh = await add(userId, 'failed', '2026-11-04');
    const ids = (await list()).map((x) => x.id);
    expect(ids).not.toContain(old);
    expect(ids).toContain(fresh);
    const kept = await db.select().from(notifications).where(eq(notifications.userId, userId));
    expect(kept.map((r) => r.id)).toEqual(expect.arrayContaining([before, old, fresh]));
  });

  it('ota-onada — farzand va guruh, xodimda — null', async () => {
    const userId = await createUserWithRole(db, 'guardian', '+998905550302');
    const [g] = await db
      .insert(guardians)
      .values({ userId, fullName: 'Ota Ona', phone: '+998905550302' })
      .returning();
    const [s] = await db
      .insert(students)
      .values({ fullName: 'Aliyev Vali', searchName: 'aliyev vali' })
      .returning();
    await db
      .insert(studentGuardians)
      .values({ studentId: s!.id, guardianId: g!.id, relation: 'mother' });
    const parent = await add(userId, 'failed', '2026-11-05');
    const staffId = await createUserWithRole(db, 'admin', '+998905550303');
    const staff = await add(staffId, 'failed', '2026-11-05');
    const items = await list();
    expect(items.find((x) => x.id === parent)?.person).toEqual({
      kind: 'guardian',
      studentNames: ['Aliyev Vali'],
      studentIds: [s!.id],
      groups: [],
    });
    expect(items.find((x) => x.id === staff)?.person).toBeNull();
  });
});
