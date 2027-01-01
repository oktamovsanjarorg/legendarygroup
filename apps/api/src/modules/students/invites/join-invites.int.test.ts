import type {
  BotJoinInvitePeekResult,
  BotJoinResult,
  GroupInvite,
  RoleCode,
  SendInviteSheetResult,
  StudentInviteResult,
  StudentJoinRequestItem,
} from '@lg/contracts';
import {
  auditLogs,
  closeDb,
  createDb,
  type Database,
  guardianInvites,
  joinInvites,
  notifications,
  seed,
  studentJoinRequests,
  students,
  users,
} from '@lg/db';
import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TEST_ENV } from '../../../test/env.js';
import { createUserWithRole, tokenFor, tokensForAllRoles } from '../../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../../test/test-app.js';

/** T-558 (Q-147): oʻquvchi va guruh havolasi — kim yaratadi, kimni ulaydi, qachon oʻladi. */
let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let admin: string;
let adminId: string;
let teacher: string;
let teacherId: string;
let stranger: string;
let groupId: string;
let otherGroup: string;
let phoneN = 0;
let tgN = BigInt(Date.now()) * 100n;

const nextPhone = () => `+99893555${String((phoneN += 1)).padStart(4, '0')}`;
const nextTg = () => (tgN += 1n);
type Method = 'GET' | 'POST' | 'DELETE';
const api = (method: Method, url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const internal = (url: string, payload: object, token: string = TEST_ENV.INTERNAL_API_TOKEN) =>
  t.app.inject({
    method: 'POST',
    url: `/internal/${url}`,
    headers: { 'x-internal-token': token },
    payload,
  });
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;
const tokenOf = (url: string | null) => /start=(?:st_|g_|gi_)(.+)$/.exec(url ?? '')?.[1] ?? '';

async function newStudent(fullName: string, group: string | null = groupId) {
  const phone = nextPhone();
  const id = idOf(await api('POST', 'students', admin, { fullName, phone }));
  if (group)
    await api('POST', 'enrollments', admin, {
      studentId: id,
      groupId: group,
      startDate: '2026-11-01',
    });
  return { id, phone, fullName };
}
const selfInvite = async (id: string, token = admin) =>
  (await api('POST', `students/${id}/self-invite`, token)).json<StudentInviteResult>();
const openGroup = async (id: string, replace = false, token = admin) =>
  (await api('POST', `groups/${id}/invite`, token, { replace })).json<GroupInvite>();
const peek = async (token: string) =>
  (await internal('join-invite/peek', { token })).json<BotJoinInvitePeekResult>();
const join = async (input: {
  tg?: bigint;
  fullName: string;
  phone: string;
  inviteToken?: string;
  phoneVerified?: boolean;
}) => {
  const { tg = nextTg(), phoneVerified = true, ...rest } = input;
  return (
    await internal('join', { telegramId: String(tg), phoneVerified, ...rest })
  ).json<BotJoinResult>();
};
const userOf = async (id: string) =>
  (await db.select({ u: students.userId }).from(students).where(eq(students.id, id)))[0]?.u ?? null;
const requestBy = async (phone: string) =>
  (await api('GET', 'students/join-requests', admin))
    .json<StudentJoinRequestItem[]>()
    .find((r) => r.phone === phone);

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 3 });
  tokens = await tokensForAllRoles(t, db);
  adminId = await createUserWithRole(db, 'admin');
  admin = await tokenFor(t, db, adminId, 'admin');
  teacherId = await createUserWithRole(db, 'teacher');
  teacher = await tokenFor(t, db, teacherId, 'teacher');
  stranger = await tokenFor(t, db, await createUserWithRole(db, 'teacher'), 'teacher');
  await db.update(users).set({ telegramId: nextTg() }).where(eq(users.id, adminId));
  await db.update(users).set({ telegramId: nextTg() }).where(eq(users.id, teacherId));
  const courseId = idOf(
    await api('POST', 'courses', admin, {
      name: 'Matematika',
      defaultMonthlyPrice: '1',
      lessonDurationMin: 60,
    }),
  );
  const group = async (name: string, teachers: object[]) =>
    idOf(
      await api('POST', 'groups', admin, {
        courseId,
        name,
        maxStudents: 30,
        startDate: '2026-11-01',
        monthlyPrice: '1',
        teachers,
      }),
    );
  groupId = await group('QR-A', [{ teacherId, role: 'main' }]);
  otherGroup = await group('QR-B', []);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-558: kim havola yaratadi (forbidden)', () => {
  it('oʻquvchi va ota-ona — hammasi 403; begona ustoz — 404; loginsiz — 401', async () => {
    const s = await newStudent('Ruxsat Tekshiruvi');
    const calls: [Method, string, object?][] = [
      ['POST', `students/${s.id}/self-invite`],
      ['GET', `groups/${groupId}/invite`],
      ['POST', `groups/${groupId}/invite`, {}],
      ['DELETE', `groups/${groupId}/invite`],
      ['POST', 'invite-sheets/send', { studentId: s.id, kind: 'student' }],
      ['POST', 'invite-sheets/send', { groupId, kind: 'group' }],
    ];
    for (const [method, url, body] of calls) {
      for (const role of ['student', 'guardian'] as const)
        expect((await api(method, url, tokens.get(role)!, body)).statusCode, `${role} ${url}`).toBe(
          403,
        );
      expect((await api(method, url, stranger, body)).statusCode, `begona ${url}`).toBe(404);
      expect((await api(method, url, 'xato', body)).statusCode, `loginsiz ${url}`).toBe(401);
    }
    expect(await db.select().from(joinInvites).where(eq(joinInvites.studentId, s.id))).toHaveLength(
      0,
    );
  });

  it('ustoz oʻz oʻquvchisi va guruhiga yaratadi; begona guruhga — 404', async () => {
    const s = await newStudent('Ustozning Bolasi');
    expect((await selfInvite(s.id, teacher)).url).toContain('?start=st_');
    expect((await openGroup(groupId, false, teacher)).status).toBe('active');
    expect((await api('POST', `groups/${otherGroup}/invite`, teacher, {})).statusCode).toBe(404);
  });

  it('bot yoʻli ichki kalitsiz yopiq', async () => {
    expect((await internal('join-invite/peek', { token: 'A'.repeat(32) }, 'xato')).statusCode).toBe(
      401,
    );
  });
});

describe('T-558: oʻquvchining oʻz havolasi', () => {
  it('havola faqat ismni ochadi; bazada token emas, xesh; audit yoziladi (token yoʻq)', async () => {
    const s = await newStudent('Faqat Ism');
    const token = tokenOf((await selfInvite(s.id)).url);
    expect(await peek(token)).toEqual({ kind: 'student', name: 'Faqat Ism' });
    const [row] = await db.select().from(joinInvites).where(eq(joinInvites.studentId, s.id));
    expect(row?.tokenHash).not.toContain(token);
    const logs = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, s.id), eq(auditLogs.action, 'student_invite.created')));
    expect(logs).toHaveLength(1);
    expect(JSON.stringify(logs[0]?.after)).not.toContain(token);
  });

  it('raqam bazadagiga mos → oʻzi tasdiqlanadi; havola boshqa ishlamaydi', async () => {
    const s = await newStudent('Mos Raqam');
    const first = tokenOf((await selfInvite(s.id)).url);
    const second = tokenOf((await selfInvite(s.id)).url);
    const r = await join({ fullName: 'Boshqa Yozuv', phone: s.phone, inviteToken: second });
    expect(r).toMatchObject({ result: 'linked', fullName: 'Mos Raqam' });
    expect(await userOf(s.id)).not.toBeNull();
    expect(await peek(first)).toEqual({ kind: null });
    expect(await peek(second)).toEqual({ kind: null });
    const again = await api('POST', `students/${s.id}/self-invite`, admin);
    expect(again.statusCode).toBe(409);
    expect(again.body).toContain('STUDENT_TELEGRAM_LINKED');
  });

  it('raqam boshqa → ulanmaydi; soʻrovda havoladagi oʻquvchi birinchi, bir bosishda bogʻlanadi', async () => {
    const s = await newStudent('Havolali Bola');
    const token = tokenOf((await selfInvite(s.id)).url);
    const phone = nextPhone();
    const r = await join({ fullName: 'Umuman Oʻxshamas', phone, inviteToken: token });
    expect(r.result).toBe('pending');
    expect(await userOf(s.id)).toBeNull();
    const item = (await requestBy(phone))!;
    expect(item.suggestions[0]).toMatchObject({ studentId: s.id, invited: true, strong: true });
    const [card] = (
      await db.select().from(notifications).where(eq(notifications.userId, teacherId))
    ).filter((n) => n.title?.includes('Oʻxshamas'));
    expect(card?.body).toContain('Havolali Bola havolasi bilan keldi');
    const ok = await api('POST', `students/join-requests/${item.id}/decide`, teacher, {
      action: 'link',
      studentId: s.id,
    });
    expect(ok.statusCode).toBe(200);
    expect(await userOf(s.id)).not.toBeNull();
    expect(await peek(token)).toEqual({ kind: null });
  });

  it('qoʻlda yozilgan raqam mos boʻlsa ham oʻzi tasdiqlanmaydi (Telegram tasdiqlamagan)', async () => {
    const s = await newStudent('Yozilgan Raqam');
    const token = tokenOf((await selfInvite(s.id)).url);
    const r = await join({
      fullName: 'Kimdir Begona',
      phone: s.phone,
      inviteToken: token,
      phoneVerified: false,
    });
    expect(r.result).toBe('pending');
    expect(await userOf(s.id)).toBeNull();
  });

  it('muddati oʻtgan havola — havolasizdek: ism ochilmaydi, soʻrov yoʻqolmaydi', async () => {
    const s = await newStudent('Eski Havola');
    const token = tokenOf((await selfInvite(s.id)).url);
    await db
      .update(joinInvites)
      .set({ expiresAt: new Date('2026-01-01T00:00:00Z') })
      .where(eq(joinInvites.studentId, s.id));
    expect(await peek(token)).toEqual({ kind: null });
    const phone = nextPhone();
    const r = await join({ fullName: 'Zzz Qqq', phone, inviteToken: token });
    expect(r.result).toBe('pending');
    expect((await requestBy(phone))?.suggestions.some((x) => x.invited)).toBe(false);
  });

  it('oʻquvchi havolasi ota-ona havolasi oʻrniga oʻtmaydi va aksincha', async () => {
    const s = await newStudent('Turi Boshqa');
    const mine = tokenOf((await selfInvite(s.id)).url);
    const parent = tokenOf(
      (await api('POST', `students/${s.id}/guardian-invite`, admin)).json<{ url: string }>().url,
    );
    const asParent = await internal('guardian-invite/accept', {
      token: mine,
      telegramId: String(nextTg()),
      phone: nextPhone(),
      fullName: 'Begona',
      phoneVerified: true,
    });
    expect(asParent.json<{ result: string }>().result).toBe('invalid');
    expect(await peek(parent)).toEqual({ kind: null });
    // Eski ota-ona havolalari avvalgidek ishlaydi
    const ok = await internal('guardian-invite/accept', {
      token: parent,
      telegramId: String(nextTg()),
      phone: nextPhone(),
      fullName: 'Onasi',
      phoneVerified: true,
    });
    expect(ok.json<{ result: string }>().result).toBe('linked');
  });
});

describe('T-558: guruh havolasi', () => {
  it('bir vaqtda ochilsa ham bitta havola; qayta ochilganda oʻsha QR', async () => {
    const all = await Promise.all(Array.from({ length: 6 }, () => openGroup(otherGroup)));
    expect(new Set(all.map((g) => g.url)).size).toBe(1);
    const shown = (
      await api('GET', `groups/${otherGroup}/invite`, tokens.get('director')!)
    ).json<GroupInvite>();
    expect(shown.url).toBe(all[0]?.url);
    const active = await db
      .select()
      .from(joinInvites)
      .where(and(eq(joinInvites.groupId, otherGroup), isNull(joinInvites.disabledAt)));
    expect(active).toHaveLength(1);
  });

  it('almashtirish — eskisi shu zahoti oʻladi; oʻchirish — holat «off», keyin yangisi ochiladi', async () => {
    const old = await openGroup(groupId);
    const fresh = await openGroup(groupId, true);
    expect(fresh.url).not.toBe(old.url);
    expect(await peek(tokenOf(old.url))).toEqual({ kind: null });
    expect(await peek(tokenOf(fresh.url))).toEqual({ kind: 'group', name: 'QR-A' });
    const off = await api('DELETE', `groups/${groupId}/invite`, teacher);
    expect(off.json<GroupInvite>()).toEqual({ status: 'off', url: null, expiresAt: null });
    expect(await peek(tokenOf(fresh.url))).toEqual({ kind: null });
    expect((await openGroup(groupId)).status).toBe('active');
    const actions = await db
      .select({ a: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, groupId));
    expect(actions.map((x) => x.a)).toEqual(
      expect.arrayContaining(['group_invite.created', 'group_invite.disabled']),
    );
  });

  it('roʻyxatdagi oʻquvchi (raqami mos) — oʻzi tasdiqlanadi', async () => {
    const s = await newStudent('Guruhdagi Bola');
    const token = tokenOf((await openGroup(groupId)).url);
    const r = await join({ fullName: 'Guruhdagi Bola', phone: s.phone, inviteToken: token });
    expect(r.result).toBe('linked');
    // Guruh havolasi koʻp martalik — hamon ochiq
    expect((await peek(token)).kind).toBe('group');
  });

  it('roʻyxatda yoʻq → kutadi, guruhi tayyor turadi; ustoz bir bosishda qoʻshadi', async () => {
    const token = tokenOf((await openGroup(groupId)).url);
    const phone = nextPhone();
    const r = await join({ fullName: 'Mutlaqo Yangi', phone, inviteToken: token });
    expect(r.result).toBe('pending');
    const item = (await requestBy(phone))!;
    expect(item.invitedGroup).toEqual({ id: groupId, name: 'QR-A' });
    const ok = await api('POST', `students/join-requests/${item.id}/decide`, teacher, {
      action: 'group',
      groupId,
    });
    expect(ok.statusCode).toBe(200);
    const [row] = await db
      .select()
      .from(studentJoinRequests)
      .where(eq(studentJoinRequests.phone, phone));
    expect(row?.status).toBe('approved');
    expect(row?.inviteId).not.toBeNull();
  });
});

describe('T-558: chop etish (PDF bot chatiga)', () => {
  it('bitta oʻquvchi, ota-onalar, oʻquvchilar va guruh varaqlari', async () => {
    const s = await newStudent('Varaq Bola');
    const send = async (body: object, token = admin) =>
      (await api('POST', 'invite-sheets/send', token, body)).json<SendInviteSheetResult>();
    expect(await send({ studentId: s.id, kind: 'guardian' })).toEqual({
      status: 'queued',
      count: 1,
    });
    expect(await send({ studentId: s.id, kind: 'student' }, teacher)).toEqual({
      status: 'queued',
      count: 1,
    });
    expect((await send({ groupId, kind: 'student' })).count).toBeGreaterThan(1);
    expect((await send({ groupId, kind: 'guardian' })).count).toBeGreaterThan(1);
    // T-638: qogʻozdagi shaxsiy karta 60 kun, ekrandagi havola — avvalgidek 7 kun
    const days = async (table: typeof joinInvites | typeof guardianInvites) =>
      (await db.select().from(table).where(eq(table.studentId, s.id))).map((i) =>
        Math.round((i.expiresAt.getTime() - i.createdAt.getTime()) / 86_400_000),
      );
    expect(new Set([...(await days(joinInvites)), ...(await days(guardianInvites))])).toEqual(
      new Set([60]),
    );
    await api('POST', `students/${s.id}/guardian-invite`, admin);
    expect((await days(guardianInvites)).sort()).toContain(7);
    const before = await openGroup(groupId);
    expect((await send({ groupId, kind: 'group' })).count).toBe(1);
    // Chop etish guruh havolasini almashtirmaydi
    expect((await openGroup(groupId)).url).toBe(before.url);
    const files = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, adminId), eq(notifications.type, 'report_file')));
    expect(files).toHaveLength(4);
    // T-581: bitta QR — rasm, har kishiga alohida — PDF
    const sent = files.map(
      (f) => f.payload as { fileType: string; fileName: string; caption: string },
    );
    const images = sent.filter((p) => p.fileType === 'image');
    expect(images).toHaveLength(2);
    expect(images.map((p) => p.caption.split('\n')[1]?.split(',')[0]).sort()).toEqual([
      'Guruh uchun',
      'Ota-onasi uchun',
    ]);
    for (const p of sent.filter((x) => x.fileType === 'document')) {
      expect(p.fileName).toMatch(/, QR kartalar\.pdf$/);
      expect(p.caption).toMatch(/^QR kartalar: .+, \d+ ta\. /);
    }
  });

  it('Telegrami ulanmagan xodim — 409', async () => {
    const s = await newStudent('Telegramsiz Xodim');
    const res = await api('POST', 'invite-sheets/send', tokens.get('director')!, {
      studentId: s.id,
      kind: 'student',
    });
    expect(res.statusCode).toBe(409);
  });
});
