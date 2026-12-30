import type { PaymentDetail, RoleCode } from '@lg/contracts';
import { closeDb, createDb, type Database, notifications, seed, students, users } from '@lg/db';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { QUEUES, QueueService } from '../../common/queue/queue.service.js';
import { linkParentOnBot } from '../../test/parent-link.js';
import { createUserWithRole, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { NotificationsService } from '../notifications/index.js';
import { TelegramOutbox, toJobId } from '../telegram/index.js';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let n = 0;
const NB = '\u00a0';
const sum = (v: string) => `${v}${NB}soʻm`;

const call = (method: 'POST', url: string, payload: object, headers: object = {}) =>
  t.app.inject({
    method,
    url: `/api/${url}`,
    payload,
    headers: { authorization: `Bearer ${tokens.get('director')}`, ...headers },
  });

const student = async (name: string, selfOnBot = false) => {
  n += 1;
  const res = await call('POST', 'students', {
    fullName: name,
    phone: `+99890300${String(n).padStart(4, '0')}`,
  });
  const id = res.json<{ id: string }>().id;
  if (selfOnBot) {
    const userId = await createUserWithRole(
      db,
      'student',
      `+99890400${String(n).padStart(4, '0')}`,
    );
    await db
      .update(users)
      .set({ telegramId: BigInt(`${Date.now()}${n}`) })
      .where(eq(users.id, userId));
    await db.update(students).set({ userId }).where(eq(students.id, id));
  }
  return id;
};

const parentOf = async (studentId: string) => {
  const { userId } = await linkParentOnBot(db, studentId);
  n += 1;
  await db
    .update(users)
    .set({ telegramId: BigInt(`${Date.now()}${n}`) })
    .where(eq(users.id, userId));
  return userId;
};

const pay = async (studentId: string, amount: string) => {
  const res = await call(
    'POST',
    'billing/payments',
    { studentId, amount, method: 'cash' },
    { 'idempotency-key': `receipt_test_${Date.now()}_${++n}` },
  );
  expect(res.statusCode, res.body).toBe(201);
  return res.json<PaymentDetail>();
};
const reverse = async (id: string) => {
  const res = await call('POST', `billing/payments/${id}/reverse`, { reason: 'Xato kiritildi' });
  expect(res.statusCode, res.body).toBe(201);
};

/** Shu toʻlovning xabarlari: chek (`receipt`) va bekor (`cancel`). */
const messages = (kind: 'receipt' | 'cancel', paymentId: string) =>
  db
    .select()
    .from(notifications)
    .where(like(notifications.dedupeKey, `payment-${kind}:${paymentId}:%`));
const jobOf = (key: string) => t.app.get(QueueService).queue(QUEUES.telegram).getJob(toJobId(key)!);
const delivered = async (paymentId: string) => {
  for (const row of await messages('receipt', paymentId))
    await t.app.get(NotificationsService).markSent(row.id);
};

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('FR-PAY-2: chek kimga boradi (Sanjar, 30.12)', () => {
  it('ulangan ota-ona yoʻq — oʻquvchining oʻziga, ovozsiz (tunda)', async () => {
    const id = await student('Vali Aliyev', true);
    const p = await pay(id, '600000');
    expect(p).toMatchObject({ guardiansNotified: 0, studentNotified: true });
    const [msg] = await messages('receipt', p.id);
    const [s] = await db.select().from(students).where(eq(students.id, id));
    expect(msg?.userId).toBe(s?.userId);
    expect(msg?.body).toBe(
      `✅ Toʻlov qabul qilindi\nVali Aliyev: ${sum(`600${NB}000`)}\nChek raqami: ${p.receiptNumber}`,
    );
    const job = await jobOf(msg!.dedupeKey!);
    expect(job?.data.silentAtNight).toBe(true);
    expect(job?.delay).toBe(0);
    expect(JSON.stringify(job?.data.payload)).toContain('/verify/');
    expect(JSON.stringify(job?.data.payload)).not.toContain('web_app');
  });

  it('ota-ona ulangan — faqat unga; hech kim ulanmagan — xabarsiz', async () => {
    const id = await student('Ali Valiyev', true);
    const parent = await parentOf(id);
    const p = await pay(id, '600000');
    expect(p).toMatchObject({ guardiansNotified: 1, studentNotified: false });
    expect((await messages('receipt', p.id)).map((m) => m.userId)).toEqual([parent]);
    const lonely = await pay(await student('Yolgʻiz Bola'), '600000');
    expect(await messages('receipt', lonely.id)).toEqual([]);
    await reverse(lonely.id);
    expect(await messages('cancel', lonely.id)).toEqual([]);
  });
});

describe('BR-16: toʻlov bekor qilindi (Sanjar, 30.12)', () => {
  it('chek hali ketmagan — u ham, uzr ham ketmaydi', async () => {
    const id = await student('Ali Valiyev');
    await parentOf(id);
    const p = await pay(id, '600000');
    const [msg] = await messages('receipt', p.id);
    await reverse(p.id);
    expect(await jobOf(msg!.dedupeKey!)).toBeUndefined();
    expect(await messages('receipt', p.id)).toEqual([]);
    expect(await messages('cancel', p.id)).toEqual([]);
  });

  it('chek yetgan — olganga uzr, biroz kutib (toʻgʻrisi kiritilishi mumkin)', async () => {
    const id = await student('Ali Valiyev');
    const parent = await parentOf(id);
    const p = await pay(id, '600000');
    await delivered(p.id);
    await reverse(p.id);
    const [sorry] = await messages('cancel', p.id);
    expect(sorry?.userId).toBe(parent);
    expect(sorry?.body).toBe(
      `Uzr, toʻlov yozuvi bekor qilindi. Ali Valiyev: ${sum(`600${NB}000`)}, chek ${p.receiptNumber}. Savolingiz boʻlsa, shu chatga yozing.`,
    );
    const job = await jobOf(sorry!.dedupeKey!);
    expect(job?.data.silentAtNight).toBe(true);
    expect(job?.delay).toBeGreaterThan(9 * 60_000);
  });

  it('darhol qayta kiritildi — ikki xabar oʻrniga bitta «toʻgʻrilandi»', async () => {
    const id = await student('Ali Valiyev');
    await parentOf(id);
    const wrong = await pay(id, '600000');
    await delivered(wrong.id);
    await reverse(wrong.id);
    const [sorry] = await messages('cancel', wrong.id);
    const right = await pay(id, '500000');
    expect(await messages('cancel', wrong.id)).toEqual([]);
    expect(await jobOf(sorry!.dedupeKey!)).toBeUndefined();
    const [msg] = await messages('receipt', right.id);
    expect(msg?.body).toBe(
      `✅ Toʻlov yozuvi toʻgʻrilandi\nAli Valiyev: ${sum(`500${NB}000`)}\nChek raqami: ${right.receiptNumber}\nAvvalgi chek ${wrong.receiptNumber} (${sum(`600${NB}000`)}) bekor qilindi.`,
    );
  });

  it('avvalgi versiyada ketgan (yozuvsiz), hali navbatdagi chek — navbatdan olinadi', async () => {
    const id = await student('Ali Valiyev');
    const { guardianId, userId } = await linkParentOnBot(db, id);
    await db.update(users).set({ telegramId: 5_551_234n }).where(eq(users.id, userId));
    const p = await pay(id, '600000');
    await db
      .delete(notifications)
      .where(like(notifications.dedupeKey, `payment-receipt:${p.id}:%`));
    const old = `payment-receipt:${p.id}:${guardianId}`;
    await t.app
      .get(TelegramOutbox)
      .enqueue({ method: 'sendMessage', chatId: '1', payload: {} }, { dedupeKey: old });
    await reverse(p.id);
    expect(await jobOf(old)).toBeUndefined();
    expect(await messages('cancel', p.id)).toEqual([]);
  });
});
