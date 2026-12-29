import type { ChatInbox, ChatThread, MyChat, RoleCode } from '@lg/contracts';
import {
  auditLogs,
  chatMessages,
  chatThreads,
  closeDb,
  courses,
  createDb,
  type Database,
  guardians,
  notifications,
  seed,
  studentGuardians,
  students,
  users,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SYSTEM_ACTOR } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { StorageService } from '../../common/storage/storage.service.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { FilesService } from '../files/index.js';

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

/** T-561: Ustoz platformasidagidek «Xabarlar» — roʻyxat, bir nechtasiga yozish, fayl, takror. */
describe('Xabarlar roʻyxati va yuborish (T-561)', () => {
  let t: TestApp;
  let db: Database;
  let tokens: Map<RoleCode, string>;
  let teacherToken: string;
  let groupId: string;
  let aliId: string;
  let parentId: string;
  let parentToken: string;
  let otherParentId: string;
  const TG = BigInt(Date.now()) * 10n;

  const api = (method: 'GET' | 'POST', url: string, token: string, payload?: object) =>
    t.app.inject({
      method,
      url: `/api/${url}`,
      payload,
      headers: { authorization: `Bearer ${token}` },
    });
  const inbox = async (token: string) => (await api('GET', 'chat/inbox', token)).json<ChatInbox>();
  const rowOf = async (userId: string) =>
    (await inbox(tokens.get('admin')!)).items.find((i) => i.userId === userId);

  async function student(fullName: string, phone: string) {
    const res = await api('POST', 'students', tokens.get('admin')!, { fullName, phone });
    return res.json<{ id: string }>().id;
  }
  async function parentOf(studentId: string, phone: string, tg: bigint | null) {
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
    const teacherId = await createUserWithRole(db, 'teacher', '+998907770102');
    teacherToken = await tokenFor(t, db, teacherId, 'teacher');
    const admin = tokens.get('admin')!;
    const [c] = await db
      .insert(courses)
      .values({ name: 'Matematika', defaultMonthlyPrice: 400000n, lessonDurationMin: 60 })
      .returning();
    const today = t.app.get<Clock>(CLOCK_TOKEN).today();
    const g = await api('POST', 'groups', admin, {
      name: 'Matematika-1',
      courseId: c!.id,
      maxStudents: 10,
      startDate: today,
      teachers: [{ teacherId, role: 'main' }],
    });
    groupId = g.json<{ id: string }>().id;
    aliId = await student('Valiyev Ali', '+998901110101');
    const enrolled = await api('POST', 'enrollments', admin, {
      studentId: aliId,
      groupId,
      startDate: today,
    });
    expect(enrolled.statusCode).toBe(201);
    parentId = await parentOf(aliId, '+998905550201', TG + 1n);
    parentToken = await tokenFor(t, db, parentId, 'guardian');
    const other = await student('Aliyev Vali', '+998901110102');
    otherParentId = await parentOf(other, '+998905550202', TG + 2n);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await closeDb(db);
    await t.close();
  });

  it('FR-MSG-3: botga kirgan har kim roʻyxatda, hali yozishmasi yoʻq boʻlsa ham', async () => {
    const list = await inbox(tokens.get('admin')!);
    expect(list.groups).toEqual([{ id: groupId, name: 'Matematika-1' }]);
    expect(list.tags).toContain('debtor');
    expect(list.items.find((i) => i.userId === parentId)).toMatchObject({
      role: 'guardian',
      children: ['Valiyev Ali'],
      groupIds: [groupId],
      last: null,
      unread: 0,
    });
    // Oʻzi ulanmagan oʻquvchi — kartasini ochish uchun.
    const ali = list.items.find((i) => i.studentId === aliId);
    expect(ali?.userId).toBeNull();
    expect(ali?.tags).toEqual(expect.arrayContaining(['unlinked', 'fresh']));
    expect(ali?.tags).not.toContain('noParent');
  });

  it('FR-MSG-5: ustoz — faqat oʻz odamlari; qarz, tekinlik va ulanmaganlar koʻrinmaydi', async () => {
    const list = await inbox(teacherToken);
    expect(list.items.map((i) => i.userId)).toEqual([parentId]);
    expect(list.groups.map((g) => g.id)).toEqual([groupId]);
    expect(list.tags).toEqual(['noParent', 'fresh']);
  });

  it('arxivdagi ulanmagan oʻquvchi roʻyxatda yoʻq, ota-onasida «ketgan» tegi', async () => {
    const gone = await student('Ketgan Bola', '+998901110103');
    const parent = await parentOf(gone, '+998905550203', TG + 3n);
    await db.update(students).set({ archivedAt: new Date() }).where(eq(students.id, gone));
    const { items } = await inbox(tokens.get('admin')!);
    expect(items.some((i) => i.studentId === gone)).toBe(false);
    expect(items.find((i) => i.userId === parent)?.tags).toEqual(['left']);
  });

  it('takror yuborish (bir xil kalit) — bitta xabar, bitta bildirishnoma, bitta audit', async () => {
    const admin = tokens.get('admin')!;
    const body = { text: 'Ertaga dars bor', key: '0b8f7f5e-1111-4a6b-9a3f-000000000001' };
    const url = `chat/threads/${parentId}/messages`;
    await Promise.all([api('POST', url, admin, body), api('POST', url, admin, body)]);
    const last = await api('POST', url, admin, body);
    const mine = last.json<ChatThread>().items.filter((i) => i.text === body.text);
    expect(mine).toHaveLength(1);
    expect(mine[0]!.delivery).toBe('pending');
    const key = `chat-reply-${mine[0]!.id}`;
    const sent = await db.select().from(notifications).where(eq(notifications.dedupeKey, key));
    expect(sent).toHaveLength(1);
    const log = await db.select().from(auditLogs).where(eq(auditLogs.entityId, mine[0]!.id));
    expect(log.filter((a) => a.action === 'chat.reply')).toHaveLength(1);

    await db.update(notifications).set({ status: 'sent' }).where(eq(notifications.dedupeKey, key));
    expect((await rowOf(parentId))?.last).toMatchObject({ direction: 'out', delivered: true });
  });

  it('BR-47: takror kelgan eski javob yangi savolni «javob berildi» qilib qoʻymaydi', async () => {
    const admin = tokens.get('admin')!;
    const body = { text: 'Birinchi javob', key: '0b8f7f5e-1111-4a6b-9a3f-000000000002' };
    await api('POST', `chat/threads/${parentId}/messages`, admin, body);
    await api('POST', 'chat/me/messages', parentToken, { text: 'Yana savol' });
    await api('POST', `chat/threads/${parentId}/messages`, admin, body);
    expect((await rowOf(parentId))?.unread).toBe(1);
  });

  it('BR-47: bir nechtasiga yozish — har biriga alohida, kutayotgan savol yoʻqolmaydi', async () => {
    const admin = tokens.get('admin')!;
    const blocked = await parentOf(
      await student('Bloklagan Bola', '+998901110104'),
      '+998905550204',
      TG + 4n,
    );
    await db.update(users).set({ botBlockedAt: new Date() }).where(eq(users.id, blocked));
    const body = {
      userIds: [parentId, otherParentId, blocked],
      text: 'Ertaga bayram, dars yoʻq',
      key: '0b8f7f5e-1111-4a6b-9a3f-000000000003',
    };
    for (let i = 0; i < 2; i += 1) {
      const res = await api('POST', 'chat/messages', admin, body);
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ sent: 2, missed: 1 });
    }
    const rows = await db.select().from(chatMessages).where(eq(chatMessages.text, body.text));
    expect(rows.map((r) => r.threadUserId).sort()).toEqual([parentId, otherParentId].sort());
    const [thread] = await db.select().from(chatThreads).where(eq(chatThreads.userId, parentId));
    expect(thread?.waitingSince).not.toBeNull();
  });

  it('ustoz begona ota-onani qoʻshsa — 404 va hech kimga yuborilmaydi', async () => {
    const text = 'Ustozdan xabar';
    const res = await api('POST', 'chat/messages', teacherToken, {
      userIds: [parentId, otherParentId],
      text,
      key: '0b8f7f5e-1111-4a6b-9a3f-000000000004',
    });
    expect(res.statusCode).toBe(404);
    expect(await db.select().from(chatMessages).where(eq(chatMessages.text, text))).toEqual([]);
  });

  it('📎: ota-ona fayli xodimda ochiladi; begona fayl qabul qilinmaydi', async () => {
    const box = new Map<string, Buffer>();
    const storage = t.app.get(StorageService);
    vi.spyOn(storage, 'write').mockImplementation(async (k, body) => void box.set(k, body));
    vi.spyOn(storage, 'read').mockImplementation(async (k) => box.get(k) ?? null);
    const upload = (uploadedBy: string) =>
      t.app.get(FilesService).ingest(PDF, { purpose: 'chat', uploadedBy }, SYSTEM_ACTOR);
    const own = await upload(parentId);
    const foreign = await upload(otherParentId);

    const bad = await api('POST', 'chat/me/messages', parentToken, { fileId: foreign.id });
    expect(bad.statusCode).toBe(400);
    const res = await api('POST', 'chat/me/messages', parentToken, {
      fileId: own.id,
      fileName: 'maʼlumotnoma.pdf',
    });
    expect(res.statusCode).toBe(200);
    const item = res.json<MyChat>().items.find((i) => i.fileName !== null);
    expect(item).toMatchObject({ mediaKind: 'document', fileName: 'maʼlumotnoma.pdf', text: null });
    const url = `chat/media/${item!.id}`;
    const opened = await api('GET', url, teacherToken);
    expect(opened.headers['content-type']).toContain('application/pdf');
    expect(opened.rawPayload.equals(PDF)).toBe(true);
    const otherToken = await tokenFor(t, db, otherParentId, 'guardian');
    expect((await api('GET', url, otherToken)).statusCode).toBe(404);
  });

  it('oʻz yozishmasi: bot xabari bor, xodim turlari yoʻq; ota-onaga oʻrin koʻrinmaydi', async () => {
    const base = { userId: parentId, channel: 'telegram' as const, recipient: '1', payload: {} };
    await db.insert(notifications).values([
      {
        ...base,
        type: 'monthly_parent_report',
        title: 'Oylik hisobot',
        body: 'Davomat: 90%\n🏆 Guruhdagi oʻrni: 3',
        status: 'sent',
      },
      { ...base, type: 'staff_task', title: 'Ichki', body: 'ish', status: 'sent' },
    ]);
    const { items } = (await api('GET', 'chat/me', parentToken)).json<MyChat>();
    const bot = items.filter((i) => i.kind === 'bot').map((i) => i.text);
    expect(bot).toEqual(['Oylik hisobot\nDavomat: 90%']);
    expect(items.every((i) => i.delivery === null && i.authorName === null)).toBe(true);
  });

  it('forbidden: ota-ona va oʻquvchi roʻyxatni ololmaydi, koʻpchilikka yoza olmaydi', async () => {
    const body = { userIds: [parentId], text: 'x', key: '0b8f7f5e-1111-4a6b-9a3f-000000000005' };
    for (const role of ['guardian', 'student'] as const) {
      expect((await api('GET', 'chat/inbox', tokens.get(role)!)).statusCode).toBe(403);
      expect((await api('POST', 'chat/messages', tokens.get(role)!, body)).statusCode).toBe(403);
    }
    const sent = and(eq(chatMessages.threadUserId, parentId), eq(chatMessages.text, 'x'));
    expect(await db.select().from(chatMessages).where(sent)).toEqual([]);
  });
});
