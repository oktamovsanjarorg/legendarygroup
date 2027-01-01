import type { BotJoinDecideResult, BotJoinResult, StudentJoinRequestItem } from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  enrollments,
  notifications,
  seed,
  guardians,
  studentGuardians,
  studentJoinRequests,
  students,
  users,
} from '@lg/db';
import { formatPhone } from '@lg/i18n';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createUserWithRole, tokenFor } from '../../../test/role-tokens.js';
import { TEST_ENV } from '../../../test/env.js';
import { TelegramOutbox } from '../../telegram/index.js';
import { createRealTestApp, type TestApp } from '../../../test/test-app.js';

/** T-229 (Q-131): havolasiz oʻquvchi → ism + raqam → ustoz kartasi → qaror. */
let t: TestApp;
let db: Database;
let admin: string;
let adminId: string;
let teacherId: string;
let groupA = '';
let groupB = '';
let knownId = '';
const TG = BigInt(Date.now()) * 10n + 5n;
const ADMIN_TG = TG + 1000n;
const TEACHER_TG = TG + 2000n;

const internal = (url: string, payload: object) =>
  t.app.inject({
    method: 'POST',
    url: `/internal/join${url}`,
    headers: { 'x-internal-token': TEST_ENV.INTERNAL_API_TOKEN },
    payload,
  });
const api = (method: 'GET' | 'POST' | 'DELETE', url: string, token: string, payload?: object) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${token}` },
  });
const idOf = (r: { json: <T>() => T }) => r.json<{ id: string }>().id;
const submit = async (tg: bigint, fullName: string, phone: string, phoneVerified: boolean) =>
  (
    await internal('', { telegramId: String(tg), fullName, phone, phoneVerified })
  ).json<BotJoinResult>();
const pendingOf = async (tg: bigint) =>
  (
    await db
      .select()
      .from(studentJoinRequests)
      .where(and(eq(studentJoinRequests.telegramId, tg), eq(studentJoinRequests.status, 'pending')))
  )[0]!;
const cardsFor = (userId: string) =>
  db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.type, 'staff_task')));
const actionsOf = (p: unknown) =>
  ((p as { actions?: { text: string; data: string }[][] }).actions ?? []).flat();
const press = async (tg: bigint, data: string) =>
  (await internal('/decide', { telegramId: String(tg), data })).json<BotJoinDecideResult>();

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  adminId = await createUserWithRole(db, 'admin');
  admin = await tokenFor(t, db, adminId, 'admin');
  teacherId = await createUserWithRole(db, 'teacher');
  await db.update(users).set({ telegramId: ADMIN_TG }).where(eq(users.id, adminId));
  await db.update(users).set({ telegramId: TEACHER_TG }).where(eq(users.id, teacherId));
  const courseId = idOf(
    await api('POST', 'courses', admin, {
      name: 'Ona tili',
      defaultMonthlyPrice: '1',
      lessonDurationMin: 60,
    }),
  );
  const group = (name: string, teachers: object[]) =>
    api('POST', 'groups', admin, {
      courseId,
      name,
      maxStudents: 20,
      startDate: '2026-11-01',
      monthlyPrice: '1',
      teachers,
    });
  groupA = idOf(await group('ONA-A', [{ teacherId, role: 'main' }]));
  groupB = idOf(await group('ONA-B', []));
  knownId = idOf(
    await api('POST', 'students', admin, {
      fullName: 'Dilnura Allayarova',
      phone: '+998934440001',
    }),
  );
  await api('POST', 'enrollments', admin, {
    studentId: knownId,
    groupId: groupA,
    startDate: '2026-11-01',
  });
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('T-229: bot soʻrovi', () => {
  it('Telegram raqami bazadagi oʻquvchiniki → darhol ulanadi, ustoz/admin xabar oladi', async () => {
    const id = idOf(
      await api('POST', 'students', admin, { fullName: 'Raqamli Bola', phone: '+998934440009' }),
    );
    await api('POST', 'enrollments', admin, {
      studentId: id,
      groupId: groupA,
      startDate: '2026-11-01',
    });
    expect((await submit(TG + 1n, 'Raqamli Bola', '+998934440009', true)).result).toBe('linked');
    const cards = await cardsFor(teacherId);
    expect(cards.some((c) => c.title?.includes('botga ulandi'))).toBe(true);
  });

  it('topilmadi → pending; aniq mos ism: «Bogʻlash» bor, guruh tugmalari yoʻq (47-band)', async () => {
    expect((await submit(TG + 2n, 'Dilnura Allayarova', '+998934440099', false)).result).toBe(
      'pending',
    );
    const req = await pendingOf(TG + 2n);
    expect(req.phoneVerified).toBe(false);
    const adminCard = (await cardsFor(adminId)).find((c) => c.title?.includes('Dilnura'));
    const a = actionsOf(adminCard?.payload);
    expect(a.some((b) => b.text.startsWith('🔗 Bogʻlash: Dilnura Allayarova'))).toBe(true);
    expect(a.some((b) => b.text.startsWith('➕'))).toBe(false);
    expect(adminCard?.body).toContain('⚠️');
    const teacherCard = (await cardsFor(teacherId)).find((c) => c.title?.includes('Dilnura'));
    const tb = actionsOf(teacherCard?.payload);
    expect(tb.some((b) => b.text.startsWith('🔗'))).toBe(true);
    expect(tb.some((b) => b.text.startsWith('➕'))).toBe(false);
    expect(a.every((b) => Buffer.byteLength(b.data) <= 64)).toBe(true);
  });

  it('qayta yuborish — bitta kutilayotgan soʻrov (yangilanadi)', async () => {
    await submit(TG + 2n, 'Dilnura Allayarova', '+998934440098', false);
    const rows = await db
      .select()
      .from(studentJoinRequests)
      .where(eq(studentJoinRequests.telegramId, TG + 2n));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.phone).toBe('+998934440098');
  });

  it('Telegram raqami, keyin qoʻlda boshqa raqam → har xodimga bitta karta, yangi raqam bilan', async () => {
    await submit(TG + 7n, 'Raqami Almashgan', '+998934440155', true);
    await submit(TG + 7n, 'Raqami Almashgan', '+998934440156', false);
    const mine = async (userId: string) =>
      (await cardsFor(userId)).filter((c) => c.title?.includes('Almashgan'));
    const cards = await mine(adminId);
    expect(cards).toHaveLength(1);
    expect((await mine(teacherId)).length).toBeLessThanOrEqual(1);
    expect(cards[0]?.body).toContain(`${formatPhone('+998934440156')} (qoʻlda yozilgan)`);
    expect(cards[0]?.body).not.toContain(formatPhone('+998934440155'));
  });

  it('ustoz «Bogʻlash» (oʻz guruhidagi) → ulanadi, oʻquvchiga «qabul qilindi» + «Ota-onangizni ulang»', async () => {
    const card = (await cardsFor(teacherId)).find((c) => c.title?.includes('Dilnura'));
    const link = actionsOf(card?.payload).find((b) => b.text.startsWith('🔗'))!;
    const r = await press(TEACHER_TG, link.data);
    expect(r.toast).toBe('Bajarildi');
    expect(r.result).toMatch(/^🔗 Bogʻlandi: .+ — .+, \d\d:\d\d$/);
    const [s] = await db.select().from(students).where(eq(students.id, knownId));
    const [u] = await db.select().from(users).where(eq(users.id, s!.userId!));
    expect(u?.telegramId).toBe(TG + 2n);
    const [welcome] = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, u!.id), eq(notifications.type, 'student_accepted')));
    expect(actionsOf(welcome?.payload)).toEqual([
      { text: '👨‍👩‍👧 Ota-onangizni ulang', data: 'inv:me' },
    ]);
    const again = await press(ADMIN_TG, link.data);
    expect(again.toast).toMatch(/^Allaqachon bajarilgan: .+/);
    expect(again.result).toBe(`ℹ️ ${again.toast}`);
  });

  it('ustoz boshqa guruhga qoʻsha olmaydi; admin «➕ ONA-B» → yangi oʻquvchi, guruhga yozildi', async () => {
    await submit(TG + 3n, 'Yangi Keldi', '+998934440077', true);
    const card = (await cardsFor(adminId)).find((c) => c.title?.includes('Yangi Keldi'));
    const toB = actionsOf(card?.payload).find((b) => b.text === '➕ ONA-B')!;
    expect((await press(TEACHER_TG, toB.data)).toast).toBe('Bu guruh sizniki emas');
    expect((await press(ADMIN_TG, toB.data)).result).toMatch(
      /^✅ ONA-B guruhiga qoʻshildi — .+, \d\d:\d\d$/,
    );
    const [s] = await db.select().from(students).where(eq(students.fullName, 'Yangi Keldi'));
    expect(s?.phone).toBe('+998934440077');
    const [e] = await db.select().from(enrollments).where(eq(enrollments.studentId, s!.id));
    expect(e?.groupId).toBe(groupB);
  });

  it('«Begona» → rad; xodim boʻlmagan Telegram — ruxsat yoʻq', async () => {
    await submit(TG + 4n, 'Begona Odam', '+998934440066', false);
    const card = (await cardsFor(adminId)).find((c) => c.title?.includes('Begona Odam'));
    const reject = actionsOf(card?.payload).find((b) => b.text === '🚫 Begona')!;
    expect((await press(TG + 4n, reject.data)).toast).toBe('Bu amal faqat xodim uchun');
    expect((await press(TEACHER_TG, reject.data)).result).toMatch(
      /^🚫 Begona deb belgilandi — .+, \d\d:\d\d$/,
    );
  });
});

describe('karta hal qilinsa — boshqa xodimlardagi nusxa ham yopiladi', () => {
  it('bir xodim bosdi → ikkinchisining xabari tahrirlanadi (tugmasiz, natija bilan); bosgan xodimniki — yoʻq', async () => {
    await submit(TG + 90n, 'Ikki Xodim', '+998934440190', false);
    const card = (await cardsFor(adminId)).find((c) => c.title?.includes('Ikki Xodim'))!;
    await db
      .update(notifications)
      .set({ telegramMessageId: 4242n })
      .where(eq(notifications.id, card.id));
    const add = vi.spyOn(t.app.get(TelegramOutbox), 'enqueue').mockResolvedValue('job');
    const reject = actionsOf(card.payload).find((b) => b.text === '🚫 Begona')!;
    await press(TEACHER_TG, reject.data);
    const edit = add.mock.calls.map((c) => c[0]).find((m) => m.method === 'editMessageText')!;
    expect(edit.chatId).toBe(String(ADMIN_TG));
    const p = edit.payload as { text: string; message_id: number; reply_markup: unknown };
    expect(p.message_id).toBe(4242);
    expect(p.text).toMatch(/Ikki Xodim<\/b>[\s\S]*🚫 Begona deb belgilandi — .+, \d\d:\d\d$/);
    expect(JSON.stringify(p.reply_markup)).not.toContain('callback_data');
    expect(JSON.stringify(p.reply_markup)).toContain('web_app');
    // bosgan xodimning chatiga server tahrir yubormaydi (uni bot oʻzi tahrirlaydi)
    expect(add.mock.calls.some((c) => c[0].chatId === String(TEACHER_TG))).toBe(false);
    add.mockRestore();
  });
});

describe('47-band: bazada bor oʻquvchi — avval «Bogʻlash»', () => {
  const itemOf = async (fullName: string) =>
    (await api('GET', 'students/join-requests', admin))
      .json<StudentJoinRequestItem[]>()
      .find((x) => x.fullName === fullName)!;

  it('kuchli moslik: guruhga qoʻshish rad (409), confirmNew bilan — yangi oʻquvchi', async () => {
    await api('POST', 'students', admin, { fullName: 'Jasmina Rahimova', phone: '+998934441001' });
    await submit(TG + 90n, 'Jasmina Rahimova', '+998934441002', false);
    const item = await itemOf('Jasmina Rahimova');
    expect(item.suggestions.some((s) => s.strong)).toBe(true);
    const url = `students/join-requests/${item.id}/decide`;
    const refused = await api('POST', url, admin, { action: 'group', groupId: groupB });
    expect(refused.statusCode).toBe(409);
    expect(refused.body).toContain('Bogʻlash');
    expect(
      (await db.select().from(students).where(eq(students.fullName, 'Jasmina Rahimova'))).length,
    ).toBe(1);
    const ok = await api('POST', url, admin, {
      action: 'group',
      groupId: groupB,
      confirmNew: true,
    });
    expect(ok.statusCode).toBe(200);
    expect(
      (await db.select().from(students).where(eq(students.fullName, 'Jasmina Rahimova'))).length,
    ).toBe(2);
  });

  it('kuchsiz moslik (aka-uka) — guruh tugmasi bor, tasdiqsiz qoʻshiladi', async () => {
    await api('POST', 'students', admin, { fullName: 'Bekzod Tursunov', phone: '+998934441003' });
    await submit(TG + 91n, 'Mohinur Tursunova', '+998934441004', false);
    const item = await itemOf('Mohinur Tursunova');
    expect(item.suggestions.every((s) => !s.strong)).toBe(true);
    const card = (await cardsFor(adminId)).find((c) => c.title?.includes('Mohinur'));
    expect(actionsOf(card?.payload).some((b) => b.text === '➕ ONA-B')).toBe(true);
    const ok = await api('POST', `students/join-requests/${item.id}/decide`, admin, {
      action: 'group',
      groupId: groupB,
    });
    expect(ok.statusCode).toBe(200);
  });
});

describe('T-229: Mini App va «Ota-onangizni ulang»', () => {
  it('roʻyxat — xodimga; ota-ona/oʻquvchi — 403; qaror app orqali', async () => {
    await submit(TG + 5n, 'App Orqali', '+998934440055', false);
    const list = (await api('GET', 'students/join-requests', admin)).json<
      StudentJoinRequestItem[]
    >();
    const item = list.find((x) => x.fullName === 'App Orqali')!;
    expect(item.phoneVerified).toBe(false);
    const guardian = await tokenFor(t, db, await createUserWithRole(db, 'guardian'), 'guardian');
    expect((await api('GET', 'students/join-requests', guardian)).statusCode).toBe(403);
    const res = await api('POST', `students/join-requests/${item.id}/decide`, admin, {
      action: 'reject',
    });
    expect(res.json<{ result: string }>().result).toMatch(/^🚫 Begona deb belgilandi — /);
    const again = await api('POST', `students/join-requests/${item.id}/decide`, admin, {
      action: 'reject',
    });
    expect(again.statusCode).toBe(409);
  });

  it('oʻquvchi oʻz havolasini oladi; oʻquvchi boʻlmagan — not_student', async () => {
    const ok = (await internal('/invite', { telegramId: String(TG + 2n) })).json<{
      result: string;
      url: string;
    }>();
    expect(ok.result).toBe('ok');
    expect(ok.url).toContain('?start=gi_');
    const no = (await internal('/invite', { telegramId: String(TG + 99n) })).json<{
      result: string;
    }>();
    expect(no.result).toBe('not_student');
  });

  it('/start holati: kutilayotgan oʻquvchi soʻrovi → pending_approval', async () => {
    await submit(TG + 6n, 'Kutayotgan Bola', '+998934440044', false);
    const res = await t.app.inject({
      method: 'POST',
      url: '/internal/guardian/status',
      headers: { 'x-internal-token': TEST_ENV.INTERNAL_API_TOKEN },
      payload: { telegramId: String(TG + 6n) },
    });
    expect(res.json<{ status: string }>().status).toBe('pending_approval');
  });
});

describe('T-231 (Q-133): farzandlarga ota-ona raqami yozilgan (aka-uka bitta guruhda)', () => {
  const FAMILY = '+998934447777';
  const kid = async (fullName: string) => {
    const id = idOf(await api('POST', 'students', admin, { fullName, phone: FAMILY }));
    await api('POST', 'enrollments', admin, {
      studentId: id,
      groupId: groupA,
      startDate: '2026-11-01',
    });
    return id;
  };

  it('ota-ona (boshqa ism) → ikkala farzandga ota-ona; oʻquvchi sifatida ulanmaydi', async () => {
    const a = await kid('Aziz Karimov');
    const b = await kid('Aziza Karimova');
    const r = await submit(TG + 70n, 'Gulnora Karimova', FAMILY, true);
    expect(r).toEqual({
      result: 'guardian_linked',
      children: expect.arrayContaining(['Aziz Karimov', 'Aziza Karimova']),
    });
    const [g] = await db.select().from(guardians).where(eq(guardians.phone, FAMILY));
    const links = await db
      .select()
      .from(studentGuardians)
      .where(eq(studentGuardians.guardianId, g!.id));
    expect(links.map((l) => l.studentId).sort()).toEqual([a, b].sort());
    expect(links.every((l) => l.isPrimary)).toBe(true);
    const kids = await db.select().from(students).where(eq(students.phone, FAMILY));
    expect(kids.every((k) => k.userId === null)).toBe(true);
    const [u] = await db.select().from(users).where(eq(users.id, g!.userId!));
    expect(u?.telegramId).toBe(TG + 70n);
    expect(await pendingOf(TG + 70n)).toBeUndefined();
  });

  it('raqam bitta oʻquvchiniki, ism unga mos (tartib/harf farqi) → oʻquvchi; boshqa ism → ota-ona', async () => {
    const solo = idOf(
      await api('POST', 'students', admin, {
        fullName: 'Sardor Toshmatov',
        phone: '+998934448888',
      }),
    );
    expect((await submit(TG + 71n, 'toshmatov sardor', '+998934448888', true)).result).toBe(
      'linked',
    );
    const [k] = await db.select().from(students).where(eq(students.id, solo));
    const [u] = await db.select().from(users).where(eq(users.id, k!.userId!));
    expect(u?.telegramId).toBe(TG + 71n);
    await api('POST', 'students', admin, { fullName: 'Malika Yusupova', phone: '+998934448889' });
    expect(await submit(TG + 73n, 'Nodira Yusupova', '+998934448889', true)).toEqual({
      result: 'guardian_linked',
      children: ['Malika Yusupova'],
    });
  });

  it('T-632 (BR-52): ulangan oʻquvchi oila raqami bilan qaytsa — oʻquvchi, oʻziga ota-ona emas', async () => {
    const phone = '+998934448890';
    const me = idOf(await api('POST', 'students', admin, { fullName: 'Anvar Qodirov', phone }));
    expect((await submit(TG + 74n, 'Anvar Qodirov', phone, true)).result).toBe('linked');
    expect((await submit(TG + 74n, 'Oila Boshligʻi', phone, true)).result).toBe('already_linked');
    const mine = db.select().from(studentGuardians).where(eq(studentGuardians.studentId, me));
    expect(await mine).toHaveLength(0);
  });

  it('yozilgan (tasdiqlanmagan) raqam — oilaga ulanmaydi, ustoz kartasiga', async () => {
    expect((await submit(TG + 72n, 'Begona Odam', FAMILY, false)).result).toBe('pending');
  });
});

describe('T-232: avtomatik ulanishni ustoz/admin tuzatadi', () => {
  const kid = async (fullName: string, phone: string, enroll = true) => {
    const id = idOf(await api('POST', 'students', admin, { fullName, phone }));
    if (enroll)
      await api('POST', 'enrollments', admin, {
        studentId: id,
        groupId: groupA,
        startDate: '2026-11-01',
      });
    return id;
  };
  const noticeButton = async (userId: string, text: string) => {
    const cards = await cardsFor(userId);
    for (const c of cards.reverse()) {
      const b = actionsOf(c.payload).find((x) => x.text.startsWith(text));
      if (b) return b.data;
    }
    throw new Error(`tugma yoʻq: ${text}`);
  };
  const tgOf = async (studentId: string) => {
    const [s] = await db.select().from(students).where(eq(students.id, studentId));
    if (!s?.userId) return null;
    const [u] = await db.select().from(users).where(eq(users.id, s.userId));
    return u?.telegramId ?? null;
  };

  it('ota-ona deb ulangan → «Bu — X oʻzi»: ota-ona bekor, X oʻquvchi sifatida', async () => {
    const x = await kid('Bobur Rasulov', '+998934450001');
    await kid('Bonu Rasulova', '+998934450001');
    expect((await submit(TG + 80n, 'Bobi Rasul', '+998934450001', true)).result).toBe(
      'guardian_linked',
    );
    const data = await noticeButton(teacherId, '🎓 Bu — Bobur Rasulov');
    const r = await press(TEACHER_TG, data);
    expect(r.result).toContain('oʻquvchi sifatida');
    expect(await tgOf(x)).toBe(TG + 80n);
    const [g] = await db.select().from(guardians).where(eq(guardians.phone, '+998934450001'));
    const links = await db
      .select()
      .from(studentGuardians)
      .where(eq(studentGuardians.guardianId, g!.id));
    expect(links).toEqual([]);
    expect(g!.userId).toBeNull();
    expect((await press(TEACHER_TG, data)).toast).toBe('Allaqachon bekor qilingan');
  });

  it('admin «Bekor qilish» → ota-ona uziladi, Telegram ham', async () => {
    await kid('Kamola Sobirova', '+998934450002');
    await kid('Kamron Sobirov', '+998934450002');
    await submit(TG + 81n, 'Zuhra Sobirova', '+998934450002', true);
    const [g] = await db.select().from(guardians).where(eq(guardians.phone, '+998934450002'));
    const userId = g!.userId!;
    const r = await press(ADMIN_TG, await noticeButton(adminId, '↩️ Bekor qilish'));
    expect(r.result).toContain('bekor qilindi');
    expect(
      await db.select().from(studentGuardians).where(eq(studentGuardians.guardianId, g!.id)),
    ).toEqual([]);
    const [u] = await db.select().from(users).where(eq(users.id, userId));
    expect(u?.telegramId).toBeNull();
  });

  it('oʻquvchi deb ulangan → «Bu — ota-onasi»: oʻquvchi uziladi, ota-ona boʻladi', async () => {
    const x = await kid('Shahzod Nurmatov', '+998934450003');
    expect((await submit(TG + 82n, 'Shahzod Nurmatov', '+998934450003', true)).result).toBe(
      'linked',
    );
    const r = await press(TEACHER_TG, await noticeButton(teacherId, '👨‍👩‍👧 Bu — ota-onasi'));
    expect(r.result).toContain('Ota-ona sifatida');
    expect(await tgOf(x)).toBeNull();
    const [g] = await db.select().from(guardians).where(eq(guardians.phone, '+998934450003'));
    const [link] = await db
      .select()
      .from(studentGuardians)
      .where(eq(studentGuardians.guardianId, g!.id));
    expect(link?.studentId).toBe(x);
    const [u] = await db.select().from(users).where(eq(users.id, g!.userId!));
    expect(u?.telegramId).toBe(TG + 82n);
  });

  it('T-234: ustoz oʻz guruhidagi oʻquvchining ota-onasini kartadan uza oladi', async () => {
    const x = await kid('Oydin Qodirova', '+998934450005');
    await submit(TG + 84n, 'Ra’no Qodirova', '+998934450005', true);
    const [g] = await db.select().from(guardians).where(eq(guardians.phone, '+998934450005'));
    const token = await tokenFor(t, db, teacherId, 'teacher');
    const res = await api('DELETE', `students/${x}/guardians/${g!.id}`, token);
    expect(res.statusCode).toBe(200);
    expect(
      await db.select().from(studentGuardians).where(eq(studentGuardians.guardianId, g!.id)),
    ).toEqual([]);
  });

  it('forbidden: ustoz oʻz guruhida boʻlmagan oʻquvchini tuzata olmaydi; xodim emas — rad', async () => {
    const x = await kid('Guruhsiz Bola', '+998934450004', false);
    await submit(TG + 83n, 'Guruhsiz Bola', '+998934450004', true);
    const data = await noticeButton(adminId, '↩️ Bekor qilish');
    expect((await press(TEACHER_TG, data)).toast).toBe('Bu oʻquvchi sizning guruhingizda emas');
    expect((await press(TG + 83n, data)).toast).toBe('Bu amal faqat xodim uchun');
    expect(await tgOf(x)).toBe(TG + 83n);
    expect((await press(ADMIN_TG, data)).result).toContain('uzildi');
    expect(await tgOf(x)).toBeNull();
  });
});
