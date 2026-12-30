import type { ChatThread, ChatThreadList, MyChat, RoleCode } from '@lg/contracts';
import {
  auditLogs,
  chatThreads,
  closeDb,
  courses,
  createDb,
  type Database,
  guardians,
  notifications,
  seed,
  studentGuardians,
  users,
} from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TEST_ENV } from '../../test/env.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';

/** ADR 0012: Xabarlar — FR-MSG-1…5, BR-47. */
describe('Xabarlar (T-252, ADR 0012)', () => {
  let t: TestApp;
  let db: Database;
  let tokens: Map<RoleCode, string>;
  let adminId: string;
  let teacherId: string;
  let teacherToken: string;
  let otherTeacherToken: string;
  let guardianId: string;
  let guardianToken: string;
  let loneGuardianId: string;
  const TG = BigInt(Date.now()) * 10n + 7n;

  const api = (method: 'GET' | 'POST', url: string, token: string | null, payload?: object) =>
    t.app.inject({
      method,
      url: `/api/${url}`,
      payload,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  const inbox = (payload: object) =>
    t.app.inject({
      method: 'POST',
      url: '/internal/chat/inbox',
      headers: { 'x-internal-token': TEST_ENV.INTERNAL_API_TOKEN },
      payload,
    });
  const cards = async (ownerId: string) =>
    (await db.select().from(notifications).where(eq(notifications.type, 'chat_message'))).filter(
      (n) => n.payload.ownerId === ownerId,
    );

  async function guardianOf(studentId: string, phone: string, tg: bigint | null) {
    const userId = await createUserWithRole(db, 'guardian', phone);
    if (tg) await db.update(users).set({ telegramId: tg }).where(eq(users.id, userId));
    const [g] = await db
      .insert(guardians)
      .values({ fullName: `Ota ${phone.slice(-2)}`, phone, userId })
      .returning();
    await db
      .insert(studentGuardians)
      .values({ studentId, guardianId: g!.id, relation: 'father', isPrimary: true, notify: true });
    return userId;
  }

  beforeAll(async () => {
    t = await createRealTestApp();
    await seed(t.db.url, { withTestDirector: false });
    db = createDb(t.db.url, { max: 2 });
    tokens = await tokensForAllRoles(t, db);
    adminId = await createUserWithRole(db, 'admin', '+998907770001');
    await db
      .update(users)
      .set({ telegramId: TG + 1n })
      .where(eq(users.id, adminId));
    teacherId = await createUserWithRole(db, 'teacher', '+998907770002');
    await db
      .update(users)
      .set({ telegramId: TG + 2n })
      .where(eq(users.id, teacherId));
    teacherToken = await tokenFor(t, db, teacherId, 'teacher');
    otherTeacherToken = await tokenFor(t, db, await createUserWithRole(db, 'teacher'), 'teacher');

    const admin = tokens.get('admin')!;
    const [c] = await db
      .insert(courses)
      .values({ name: 'Ingliz tili', defaultMonthlyPrice: 400000n, lessonDurationMin: 60 })
      .returning();
    const g = await api('POST', 'groups', admin, {
      name: 'IELTS-1',
      courseId: c!.id,
      maxStudents: 10,
      startDate: '2026-11-01',
      teachers: [{ teacherId, role: 'main' }],
    });
    const s1 = await api('POST', 'students', admin, {
      fullName: 'Ali Valiyev',
      phone: '+998901110001',
    });
    const s2 = await api('POST', 'students', admin, {
      fullName: 'Vali Aliyev',
      phone: '+998901110002',
    });
    const student1 = s1.json<{ id: string }>().id;
    await api('POST', 'enrollments', admin, {
      studentId: student1,
      groupId: g.json<{ id: string }>().id,
      startDate: '2026-11-01',
    });
    guardianId = await guardianOf(student1, '+998905550101', TG + 3n);
    guardianToken = await tokenFor(t, db, guardianId, 'guardian');
    loneGuardianId = await guardianOf(s2.json<{ id: string }>().id, '+998905550102', null);
  });

  afterAll(async () => {
    await closeDb(db);
    await t.close();
  });

  it('FR-MSG-1, BR-47: ota-ona ilovadan yozadi — suhbat «kutilmoqda», karta rahbar va ustozga', async () => {
    const res = await api('POST', 'chat/me/messages', guardianToken, { text: 'Salom, savol bor' });
    expect(res.statusCode).toBe(200);
    expect(res.json<MyChat>().items.map((i) => i.direction)).toEqual(['in']);
    const [thread] = await db.select().from(chatThreads).where(eq(chatThreads.userId, guardianId));
    expect(thread?.waitingSince).not.toBeNull();
    const to = (await cards(guardianId)).map((n) => n.userId);
    expect(to).toEqual(expect.arrayContaining([adminId, teacherId]));
  });

  it('FR-MSG-3: roʻyxat — kutayotgan va farzand ismi bilan; ustoz faqat oʻz guruhini koʻradi', async () => {
    const list = await api('GET', 'chat/threads?filter=waiting', tokens.get('admin')!, undefined);
    const row = list.json<ChatThreadList>().items.find((i) => i.userId === guardianId);
    expect(row).toMatchObject({ role: 'guardian', about: 'Ali Valiyev', waiting: true, unread: 1 });
    expect(list.json<ChatThreadList>().waitingCount).toBeGreaterThanOrEqual(1);
    const own = await api('GET', 'chat/threads', teacherToken, undefined);
    expect(own.json<ChatThreadList>().items.map((i) => i.userId)).toContain(guardianId);
    const other = await api('GET', 'chat/threads', otherTeacherToken, undefined);
    expect(other.json<ChatThreadList>().items).toEqual([]);
    expect((await api('GET', `chat/threads/${guardianId}`, otherTeacherToken)).statusCode).toBe(
      404,
    );
  });

  it('FR-MSG-3: odam qidiruvi guruh nomi boʻyicha ham; ustoz scope saqlanadi', async () => {
    const byGroup = await api('GET', 'chat/people?q=ielts', tokens.get('admin')!);
    expect(byGroup.json<{ userId: string }[]>().map((p) => p.userId)).toEqual([guardianId]);
    const own = await api('GET', 'chat/people?q=ielts', teacherToken);
    expect(own.json<{ userId: string }[]>().map((p) => p.userId)).toEqual([guardianId]);
    const other = await api('GET', 'chat/people?q=ielts', otherTeacherToken);
    expect(other.json<unknown[]>()).toEqual([]);
  });

  it('FR-MSG-2: admin javobi — kutish tugaydi, ota-onaga chat_reply, audit chat.reply', async () => {
    const res = await api('POST', `chat/threads/${guardianId}/messages`, tokens.get('admin')!, {
      text: 'Va alaykum, eshitaman',
    });
    expect(res.statusCode).toBe(200);
    expect(res.json<ChatThread>().waiting).toBe(false);
    const replies = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, guardianId), eq(notifications.type, 'chat_reply')));
    expect(replies).toHaveLength(1);
    // Yozishmadagi javob tunda ham darhol, lekin ovozsiz.
    expect(replies[0]?.payload).toMatchObject({ night: 'silent' });
    const audit = await db.select().from(auditLogs).where(eq(auditLogs.action, 'chat.reply'));
    expect(audit.length).toBeGreaterThanOrEqual(1);
    const mine = await api('GET', 'chat/me', guardianToken);
    const out = mine.json<MyChat>().items.at(-1);
    expect(out).toMatchObject({
      direction: 'out',
      authorName: null,
      text: 'Va alaykum, eshitaman',
    });
  });

  it('bot: ota-ona matni — «yetkazildi» bir marta, keyin jim; rasm — chek eslatmasi (Q-140)', async () => {
    const first = await inbox({ telegramId: String(TG + 3n), messageId: 11, text: 'Botdan' });
    expect(first.json()).toEqual({ status: 'ack' });
    const second = await inbox({ telegramId: String(TG + 3n), messageId: 12, text: 'Yana' });
    expect(second.json()).toEqual({ status: 'ok' });
    const photo = await inbox({
      telegramId: String(TG + 3n),
      messageId: 13,
      media: { kind: 'photo', fileId: 'AgAC-test' },
    });
    expect(photo.json()).toEqual({ status: 'ok', receiptHint: true });
    const sticker = await inbox({ telegramId: String(TG + 3n), messageId: 14, unsupported: true });
    expect(sticker.json()).toEqual({ status: 'unsupported' });
    expect((await inbox({ telegramId: '42', messageId: 1, text: 'x' })).json()).toEqual({
      status: 'skip',
    });
  });

  it('bot: ustoz kartaga Reply qiladi — javob egasiga, Replysiz xabar — skip', async () => {
    const [card] = (await cards(guardianId)).filter((n) => n.userId === teacherId);
    await db
      .update(notifications)
      .set({ telegramMessageId: 500n })
      .where(eq(notifications.id, card!.id));
    const tg = String(TG + 2n);
    expect((await inbox({ telegramId: tg, messageId: 70, text: 'Hmm' })).json()).toEqual({
      status: 'skip',
    });
    const sent = await inbox({
      telegramId: tg,
      messageId: 71,
      text: 'Ertaga keling',
      replyTo: 500,
    });
    expect(sent.json()).toEqual({ status: 'sent', name: 'Ota 01' });
    const thread = await api('GET', `chat/threads/${guardianId}`, teacherToken);
    expect(thread.json<ChatThread>().items.at(-1)).toMatchObject({
      direction: 'out',
      channel: 'bot',
    });
  });

  it('FR-MSG-4: suhbatda bot xabarlari va yetib bormagani; «Muammolar» filtri', async () => {
    await db.insert(notifications).values({
      userId: guardianId,
      type: 'attendance_absent',
      recipient: String(TG + 3n),
      title: 'Farzandingiz kelmadi',
      body: 'Ali bugun darsda yoʻq',
      status: 'blocked',
    });
    const thread = await api('GET', `chat/threads/${guardianId}`, tokens.get('admin')!);
    const kinds = thread.json<ChatThread>().items.map((i) => i.kind);
    expect(kinds).toContain('undelivered');
    const problems = await api('GET', 'chat/threads?filter=problems', tokens.get('admin')!);
    expect(problems.json<ChatThreadList>().items.map((i) => i.userId)).toEqual([guardianId]);
  });

  it('«Javob shart emas», odam qidiruvi, botga ulanmaganga javob — 409', async () => {
    await api('POST', 'chat/me/messages', guardianToken, { text: 'Rahmat' });
    const done = await api('POST', `chat/threads/${guardianId}/handled`, tokens.get('admin')!, {});
    expect(done.statusCode).toBe(200);
    const [thread] = await db.select().from(chatThreads).where(eq(chatThreads.userId, guardianId));
    expect(thread?.waitingSince).toBeNull();
    const people = await api('GET', 'chat/people?q=vali', tokens.get('director')!);
    expect(people.json<{ userId: string }[]>().map((p) => p.userId)).toEqual(
      expect.arrayContaining([guardianId, loneGuardianId]),
    );
    const lone = await api(
      'POST',
      `chat/threads/${loneGuardianId}/messages`,
      tokens.get('admin')!,
      {
        text: 'Salom',
      },
    );
    expect(lone.statusCode).toBe(409);
  });

  it('34-band: roʻyxatda faqat oʻzi yozganlar — xodim boshlagan javobsiz suhbat chiqmaydi', async () => {
    const admin = tokens.get('admin')!;
    const s = await api('POST', 'students', admin, {
      fullName: 'Sardor Qodirov',
      phone: '+998901110003',
    });
    const quiet = await guardianOf(s.json<{ id: string }>().id, '+998905550103', TG + 4n);
    const sent = await api('POST', `chat/threads/${quiet}/messages`, admin, {
      text: 'Assalomu alaykum',
    });
    expect(sent.statusCode).toBe(200);
    const ids = async () => {
      const list = await api('GET', 'chat/threads', admin);
      return list.json<{ items: { userId: string }[] }>().items.map((x) => x.userId);
    };
    expect(await ids()).not.toContain(quiet);
    const quietToken = await tokenFor(t, db, quiet, 'guardian');
    await api('POST', 'chat/me/messages', quietToken, { text: 'Vaalaykum' });
    expect(await ids()).toContain(quiet);
  });

  it('forbidden: ota-ona/oʻquvchi — xodim roʻyxati 403; xodim — /chat/me 403; tokensiz 401', async () => {
    for (const role of ['guardian', 'student'] as const)
      expect((await api('GET', 'chat/threads', tokens.get(role)!)).statusCode).toBe(403);
    for (const url of ['chat/waiting-count', 'chat/people?q=al', `chat/threads/${guardianId}`])
      expect((await api('GET', url, tokens.get('student')!)).statusCode).toBe(403);
    for (const role of ['admin', 'director', 'teacher'] as const) {
      expect((await api('GET', 'chat/me', tokens.get(role)!)).statusCode).toBe(403);
      expect(
        (await api('POST', 'chat/me/messages', tokens.get(role)!, { text: 'x' })).statusCode,
      ).toBe(403);
    }
    expect(
      (await api('POST', `chat/threads/${guardianId}/handled`, guardianToken, {})).statusCode,
    ).toBe(403);
    expect((await api('GET', 'chat/threads', null)).statusCode).toBe(401);
    const noToken = await t.app.inject({
      method: 'POST',
      url: '/internal/chat/inbox',
      payload: {},
    });
    expect(noToken.statusCode).toBe(401);
  });
});
