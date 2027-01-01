import type { RoleCode } from '@lg/contracts';
import {
  announcementRecipients,
  announcements,
  closeDb,
  courses,
  createDb,
  type Database,
  guardians,
  seed,
  studentGuardians,
  students,
  users,
} from '@lg/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole, tokensForAllRoles } from '../../test/role-tokens.js';
import { dispatchEvents } from '../../test/dispatch-event.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { BotBlocksService } from '../bot-blocks/index.js';
import { EventHandlers, OutboxService } from '../outbox/index.js';
import { NotificationsService } from '../notifications/index.js';
import { AnnouncementsService } from './announcements.service.js';

/** T-523: ommaviy xabar (hammasi/guruhlar/filial/fan, rejalash) va «botni bloklaganlar». */
describe('Ommaviy xabar va botni bloklaganlar (T-523)', () => {
  let t: TestApp;
  let db: Database;
  let tokens: Map<RoleCode, string>;
  let teacherToken: string;
  const g: string[] = [];
  const s: string[] = [];
  const guardianUsers: string[] = [];
  let studentUser: string;
  const groupIds: string[] = [];

  const auth = (role: RoleCode) => ({ authorization: `Bearer ${tokens.get(role)}` });
  const post = (url: string, payload: object, role: RoleCode = 'admin') =>
    t.app.inject({ method: 'POST', url, headers: auth(role), payload });
  const block = async (telegramId: string) => {
    const payload = { chatId: telegramId, description: 'Forbidden: bot was blocked by the user' };
    const eventId = await t.app.get(OutboxService).publish('TelegramChatBlocked', payload);
    await t.app.get(EventHandlers).dispatch({
      eventId,
      type: 'TelegramChatBlocked',
      payload,
      occurredAt: new Date().toISOString(),
    });
  };
  const blockedAt = async (userId: string) =>
    (await db.select({ at: users.botBlockedAt }).from(users).where(eq(users.id, userId)))[0]?.at;

  beforeAll(async () => {
    t = await createRealTestApp();
    await seed(t.db.url, { withTestDirector: false });
    db = createDb(t.db.url, { max: 2 });
    tokens = await tokensForAllRoles(t, db);
    teacherToken = tokens.get('teacher') ?? '';
    const [c] = await db
      .insert(courses)
      .values({ name: 'Kimyo', defaultMonthlyPrice: 500000n, lessonDurationMin: 80 })
      .returning();
    const place = ['Chelak', 'Shahar'];
    for (const i of [0, 1]) {
      const res = await post('/api/groups', {
        name: `K-${i}`,
        courseId: c!.id,
        maxStudents: 15,
        startDate: '2026-11-01',
        place: place[i],
        subject: 'Kimyo',
        teachers: [],
      });
      groupIds.push(res.json<{ id: string }>().id);
    }
    for (const i of [0, 1]) {
      const sr = await post('/api/students', {
        fullName: `Oquvchi ${i}`,
        phone: `+99890111111${i}`,
      });
      s.push(sr.json<{ id: string }>().id);
      await post('/api/enrollments', {
        studentId: s[i],
        groupId: groupIds[i],
        startDate: '2026-11-01',
      });
      const uid = await createUserWithRole(db, 'guardian', `+99890123000${i}`);
      guardianUsers.push(uid);
      await db
        .update(users)
        .set({ telegramId: BigInt(777000 + i) })
        .where(eq(users.id, uid));
      const [gd] = await db
        .insert(guardians)
        .values({ fullName: `Ota-ona ${i}`, phone: `+99890123000${i}`, userId: uid })
        .returning();
      g.push(gd!.id);
      await db.insert(studentGuardians).values({
        studentId: s[i]!,
        guardianId: gd!.id,
        relation: 'father',
        isPrimary: true,
        notify: true,
      });
    }
    // Birinchi o'quvchining o'zi ham botga ulangan
    studentUser = await createUserWithRole(db, 'student', '+998909990001');
    await db.update(users).set({ telegramId: 888001n }).where(eq(users.id, studentUser));
    await db.update(students).set({ userId: studentUser }).where(eq(students.id, s[0]!));
  });

  afterAll(async () => {
    await closeDb(db);
    await t.close();
  });

  it('403 → «bloklagan» belgisi sana bilan; ro‘yxatni faqat direktor/admin ko‘radi', async () => {
    await block('777000');
    expect(await blockedAt(guardianUsers[0]!)).toBeInstanceOf(Date);
    expect(await blockedAt(guardianUsers[1]!)).toBeNull();
    for (const role of ['admin', 'director'] as const) {
      const res = await t.app.inject({
        method: 'GET',
        url: '/api/bot-blocks',
        headers: auth(role),
      });
      expect(res.statusCode).toBe(200);
      const body = res.json<{
        total: number;
        items: { name: string; studentNames: string[]; groups: string[] }[];
      }>();
      expect(body.total).toBe(1);
      expect(body.items[0]).toMatchObject({
        name: 'Ota-ona 0',
        studentNames: ['Oquvchi 0'],
        groups: ['K-0'],
      });
    }
    // Forbidden: ustoz ham, ota-ona ham ko'rmaydi
    for (const h of [{ authorization: `Bearer ${teacherToken}` }, auth('guardian')]) {
      const res = await t.app.inject({ method: 'GET', url: '/api/bot-blocks', headers: h });
      expect(res.statusCode).toBe(403);
    }
  });

  it('o‘quvchi kartasida 🚫 (faqat direktor/admin); ustozga ko‘rinmaydi', async () => {
    const card = await t.app.inject({
      method: 'GET',
      url: `/api/students/${s[0]}`,
      headers: auth('admin'),
    });
    expect(card.json<{ botBlocked: boolean }>().botBlocked).toBe(true);
    const other = await t.app.inject({
      method: 'GET',
      url: `/api/students/${s[1]}`,
      headers: auth('admin'),
    });
    expect(other.json<{ botBlocked: boolean }>().botBlocked).toBe(false);
  });

  it('keyingi muvaffaqiyatli xabar yoki /start — belgi olinadi', async () => {
    await block('777001');
    expect(await blockedAt(guardianUsers[1]!)).toBeInstanceOf(Date);
    const id = await t.app.get(NotificationsService).notify({
      userId: guardianUsers[1]!,
      type: 'announcement',
      audience: 'guardian',
      dedupeKey: 'blk-1',
      payload: { title: 'T', body: 'Sinov xabari' },
    });
    await t.app.get(NotificationsService).markSent(id!);
    expect(await blockedAt(guardianUsers[1]!)).toBeNull();
    // /start (bot → API)
    await t.app.get(BotBlocksService).reachable(777000n);
    expect(await blockedAt(guardianUsers[0]!)).toBeNull();
  });

  it('ommaviy xabar: oldindan ko‘rish «M tasi bloklagan», hisobot yetdi/yetmadi/bloklagan', async () => {
    await block('777000');
    const q = '/api/announcements/preview?targetType=all&recipients=guardians';
    const pv = await t.app.inject({ method: 'GET', url: q, headers: auth('admin') });
    expect(pv.json()).toMatchObject({ recipientCount: 2, blockedCount: 1 });
    const send = await post('/api/announcements', {
      title: 'Hammaga',
      body: 'Shanba kuni umumiy yig‘ilish bo‘ladi.',
      targetType: 'all',
      recipients: 'guardians',
    });
    expect(send.statusCode).toBe(201);
    const ann = send.json<{ id: string; totalRecipients: number; blockedCount: number }>();
    expect(ann).toMatchObject({ totalRecipients: 2, blockedCount: 1 });
    await dispatchEvents(t, db, 'AnnouncementCreated');
    const stats = (
      await t.app.inject({
        method: 'GET',
        url: `/api/announcements/${ann.id}/stats`,
        headers: auth('admin'),
      })
    ).json<{
      blockedCount: number;
      queuedCount: number;
      recipients: { status: string; failedReason: string | null }[];
    }>();
    expect(stats.blockedCount).toBe(1);
    expect(stats.queuedCount).toBe(1);
    expect(stats.recipients.find((r) => r.status === 'blocked')?.failedReason).toBe('BOT_BLOCKED');
  });

  it('kimga: o‘quvchilar / hammasi; guruhlar (ko‘p) va filial + fan filtri', async () => {
    const count = async (qs: string) =>
      (
        await t.app.inject({
          method: 'GET',
          url: `/api/announcements/preview?${qs}`,
          headers: auth('admin'),
        })
      ).json<{ recipientCount: number }>().recipientCount;
    expect(await count('targetType=all&recipients=students')).toBe(1);
    expect(await count('targetType=all&recipients=everyone')).toBe(3);
    expect(
      await count(`targetType=group&groupIds=${groupIds.join(',')}&recipients=guardians`),
    ).toBe(2);
    expect(await count(`targetType=group&groupIds=${groupIds[1]}&recipients=guardians`)).toBe(1);
    expect(await count('targetType=all&recipients=guardians&place=Chelak')).toBe(1);
    expect(await count('targetType=all&recipients=guardians&place=Chelak&subject=Fizika')).toBe(0);
  });

  it('rejalashtirish: vaqti kelmaguncha ketmaydi, keyin bir marta ketadi; bekor qilish', async () => {
    const past = await post('/api/announcements', {
      title: 'Kech',
      body: 'O‘tgan vaqt bilan',
      targetType: 'all',
      scheduledAt: '2020-01-01T09:00:00+05:00',
    });
    expect(past.statusCode).toBe(400);
    const soon = new Date(Date.now() + 2000).toISOString();
    const res = await post('/api/announcements', {
      title: 'Shanba',
      body: 'Shanba kuni 09:00 da xabar',
      targetType: 'all',
      recipients: 'guardians',
      scheduledAt: soon,
    });
    expect(res.statusCode).toBe(201);
    const ann = res.json<{ id: string; status: string }>();
    expect(ann.status).toBe('scheduled');
    const svc = t.app.get(AnnouncementsService);
    expect(await svc.dispatchDue()).toBe(0);
    await new Promise((r) => setTimeout(r, 2200));
    expect(await svc.dispatchDue()).toBe(1);
    expect(await svc.dispatchDue()).toBe(0);
    const got = await t.app.inject({
      method: 'GET',
      url: `/api/announcements/${ann.id}`,
      headers: auth('admin'),
    });
    expect(got.json<{ status: string }>().status).toBe('processing');

    const later = await post('/api/announcements', {
      title: 'Keyin',
      body: 'Bekor qilinadigan xabar',
      targetType: 'all',
      scheduledAt: new Date(Date.now() + 3_600_000).toISOString(),
    });
    const id = later.json<{ id: string }>().id;
    expect(
      (await post(`/api/announcements/${id}/cancel`, {})).json<{ status: string }>().status,
    ).toBe('cancelled');
    expect((await post(`/api/announcements/${id}/cancel`, {})).statusCode).toBe(409);
  });

  it('T-634: rejalashtirilgan e‘lon — ro‘yxat yuborish paytida: uzilgan olmaydi, yangi qo‘shilgan oladi', async () => {
    const res = await post('/api/announcements', {
      title: 'Ertaga',
      body: 'Ertaga dars soat 10 da',
      targetType: 'all',
      recipients: 'guardians',
      scheduledAt: new Date(Date.now() + 3_600_000).toISOString(),
    });
    const { id } = res.json<{ id: string }>();
    // Orada: 1-ota-ona uzildi, 2-o‘quvchiga yangi ota-ona qo‘shildi
    await db.delete(studentGuardians).where(eq(studentGuardians.guardianId, g[0]!));
    const fresh = await createUserWithRole(db, 'guardian', '+998901230009');
    await db.update(users).set({ telegramId: 777009n }).where(eq(users.id, fresh));
    const [gd] = await db
      .insert(guardians)
      .values({ fullName: 'Yangi ota-ona', phone: '+998901230009', userId: fresh })
      .returning();
    await db
      .insert(studentGuardians)
      .values({ studentId: s[1]!, guardianId: gd!.id, relation: 'mother', isPrimary: false });
    await db
      .update(announcements)
      .set({ scheduledAt: new Date(Date.now() - 1000) })
      .where(eq(announcements.id, id));
    expect(await t.app.get(AnnouncementsService).dispatchDue()).toBe(1);
    await dispatchEvents(t, db, 'AnnouncementCreated');
    const rows = await db
      .select()
      .from(announcementRecipients)
      .where(eq(announcementRecipients.announcementId, id));
    expect(rows.map((r) => r.userId).sort()).toEqual([guardianUsers[1], fresh].sort());
    expect(rows.every((r) => r.notificationId !== null)).toBe(true);
    const [a] = await db.select().from(announcements).where(eq(announcements.id, id));
    expect(a?.totalRecipients).toBe(2);
  });

  it('forbidden: ota-ona yubora olmaydi; ustoz — faqat o‘z guruhiga', async () => {
    expect(
      (
        await post(
          '/api/announcements',
          { title: 'Xabar', body: 'Matn matn', targetType: 'all' },
          'guardian',
        )
      ).statusCode,
    ).toBe(403);
    expect(
      (await post(`/api/announcements/${groupIds[0]}/cancel`, {}, 'guardian')).statusCode,
    ).toBe(403);
    const asTeacher = await t.app.inject({
      method: 'POST',
      url: '/api/announcements',
      headers: { authorization: `Bearer ${teacherToken}` },
      payload: { title: 'Xabar', body: 'Matn matn', targetType: 'group', groupIds },
    });
    expect(asTeacher.statusCode).toBe(403);
  });
});
