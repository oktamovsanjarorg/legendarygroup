import { closeDb, createDb, type Database, notifications, outboxEvents, users } from '@lg/db';
import { eq } from 'drizzle-orm';
import type { Clock } from '@lg/domain';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../common/clock/clock.tokens.js';
import { QUEUES, QueueService } from '../common/queue/queue.service.js';
import { FilesService } from '../modules/files/index.js';
import { TelegramOutbox } from '../modules/telegram/index.js';
import {
  createWorkerTestContext,
  waitFor,
  type WorkerTestContext,
} from '../test/worker-context.js';

/** Soxta Telegram Bot API: chat_id bo'yicha javob ssenariysi. */
interface Hit {
  chatId: string;
  at: number;
}
const hits: Hit[] = [];
const uploads: string[] = [];
const calls: { chatId: string; method: string }[] = [];
const bodies: Record<string, unknown>[] = [];
const rateLimitedOnce = new Set<string>();
let fake: FastifyInstance;

async function startFakeTelegram(): Promise<string> {
  fake = Fastify();
  fake.addContentTypeParser('multipart/form-data', { parseAs: 'string' }, (_req, body, done) => {
    uploads.push(String(body));
    const chat = /name="chat_id"\r\n\r\n([^\r]*)/.exec(String(body))?.[1] ?? 'file';
    done(null, { chat_id: chat });
  });
  fake.post('/bot:token/:method', async (req, reply) => {
    const { chat_id: chatId } = req.body as { chat_id: string };
    const { method } = req.params as { method: string };
    bodies.push(req.body as Record<string, unknown>);
    hits.push({ chatId, at: Date.now() });
    calls.push({ chatId, method });
    // T-213: eski Telegram — kartochkani tanimaydi.
    if (chatId === 'oldtg' && method === 'sendRichMessage')
      return reply
        .code(400)
        .send({ ok: false, error_code: 400, description: 'Bad Request: method not found' });
    if (chatId === 'blocked')
      return reply.code(403).send({
        ok: false,
        error_code: 403,
        description: 'Forbidden: bot was blocked by the user',
      });
    if (chatId === 'bad')
      return reply
        .code(400)
        .send({ ok: false, error_code: 400, description: 'Bad Request: chat not found' });
    if (chatId === 'same')
      return reply.code(400).send({
        ok: false,
        error_code: 400,
        description:
          'Bad Request: message is not modified: specified new message content is exactly the same',
      });
    if (chatId === 'flood' && !rateLimitedOnce.has(chatId)) {
      rateLimitedOnce.add(chatId);
      return reply.code(429).send({
        ok: false,
        error_code: 429,
        description: 'Too Many Requests',
        parameters: { retry_after: 1 },
      });
    }
    return { ok: true, result: { message_id: hits.length } };
  });
  await fake.listen({ port: 0, host: '127.0.0.1' });
  const addr = fake.server.address();
  return `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;
}

let t: WorkerTestContext;
let db: Database;
const send = (chatId: string, key?: string) =>
  t.ctx
    .get(TelegramOutbox)
    .enqueue({ method: 'sendMessage', chatId, payload: { text: 'salom' } }, { dedupeKey: key });
const hitsOf = (chatId: string) => hits.filter((h) => h.chatId === chatId);

beforeAll(async () => {
  const url = await startFakeTelegram();
  t = await createWorkerTestContext([], undefined, { TELEGRAM_API_URL: url });
  db = createDb(t.db.url, { max: 1 });
});
afterAll(async () => {
  await closeDb(db);
  await t.close();
  await fake.close();
});

describe('Telegram yuboruvchi (T-010, FR-RPT-6)', () => {
  it('xabar yuboriladi; bir xil dedupeKey — bitta xabar', async () => {
    await send('100', 'evt-1');
    await send('100', 'evt-1');
    await waitFor(() => hitsOf('100').length >= 1);
    await new Promise((r) => setTimeout(r, 500));
    expect(hitsOf('100')).toHaveLength(1);
  });

  it('T-139: fayl — multipart `sendDocument` (havola emas, mazmuni)', async () => {
    vi.spyOn(t.ctx.get(FilesService), 'readForDelivery').mockResolvedValue({
      body: Buffer.from('PDF-MAZMUN'),
      mime: 'application/pdf',
    });
    await t.ctx.get(TelegramOutbox).enqueue({
      method: 'sendDocument',
      chatId: '300',
      payload: {},
      file: { id: 'f1', name: 'jadval.pdf' },
    });
    await waitFor(() => uploads.length >= 1);
    expect(uploads[0]).toContain('PDF-MAZMUN');
    expect(uploads[0]).toContain('filename="jadval.pdf"');
    expect(uploads[0]).toContain('name="document"');
  });

  it('tunda `silentAtNight` — ovozsiz, kunduzi va belgisiz — odatdagidek (yuborish paytida)', async () => {
    const clock = vi.spyOn(t.ctx.get<Clock>(CLOCK_TOKEN), 'now');
    const sentAt = async (chatId: string, when: string, silentAtNight?: boolean) => {
      clock.mockReturnValue(new Date(`${when}+05:00`));
      await t.ctx.get(TelegramOutbox).enqueue({
        method: 'sendMessage',
        chatId,
        payload: { text: 'salom' },
        ...(silentAtNight ? { silentAtNight } : {}),
      });
      await waitFor(() => hitsOf(chatId).length >= 1);
      return bodies.find((b) => b['chat_id'] === chatId)?.['disable_notification'];
    };
    expect(await sentAt('901', '2026-12-31T23:30:00', true)).toBe(true);
    expect(await sentAt('902', '2027-01-01T07:59:00', true)).toBe(true);
    expect(await sentAt('903', '2027-01-01T08:00:00', true)).toBeUndefined();
    expect(await sentAt('904', '2026-12-31T23:30:00')).toBeUndefined();
    clock.mockRestore();
  });

  it('429 retry_after — kutib qayta yuboriladi (urinish sanalmaydi), oxiri yetkaziladi', async () => {
    await send('flood');
    await waitFor(() => hitsOf('flood').length >= 2, 10_000);
    const [first, second] = hitsOf('flood');
    expect(second!.at - first!.at).toBeGreaterThanOrEqual(900);
  });

  it("bitta chatga sekundiga bittadan ko'p emas", async () => {
    await Promise.all([send('200'), send('200'), send('200')]);
    await waitFor(() => hitsOf('200').length >= 3, 10_000);
    const at = hitsOf('200').map((h) => h.at);
    expect(at[1]! - at[0]!).toBeGreaterThanOrEqual(900);
    expect(at[2]! - at[1]!).toBeGreaterThanOrEqual(900);
  });

  it('403 (bot bloklangan) — qayta urinilmaydi, TelegramChatBlocked event', async () => {
    await send('blocked');
    await waitFor(
      async () => (await db.$count(outboxEvents, eq(outboxEvents.type, 'TelegramChatBlocked'))) > 0,
    );
    await new Promise((r) => setTimeout(r, 1500));
    expect(hitsOf('blocked')).toHaveLength(1);
    const [ev] = await db
      .select()
      .from(outboxEvents)
      .where(eq(outboxEvents.type, 'TelegramChatBlocked'));
    expect(ev?.payload).toMatchObject({ chatId: 'blocked' });
  });

  it('400 — qayta urinilmaydi, dead-letter navbatiga', async () => {
    const id = await send('bad', 'bad-1');
    const dead = t.ctx.get(QueueService).queue(QUEUES.deadLetter);
    await waitFor(async () => (await dead.getJob(`telegram__${id}`)) !== undefined);
    expect(hitsOf('bad')).toHaveLength(1);
  });

  it('B-02: "message is not modified" — muvaffaqiyat: `sent`, dead-letter va alert yoʻq', async () => {
    const [u] = await db
      .insert(users)
      .values({ fullName: 'Admin B02', phone: '+998907771299' })
      .returning();
    const [n] = await db
      .insert(notifications)
      .values({ userId: u!.id, type: 'chat_message', recipient: 'same', body: 'bir xil' })
      .returning();
    const jobId = await t.ctx.get(TelegramOutbox).enqueue({
      method: 'sendMessage',
      chatId: 'same',
      payload: { text: 'bir xil' },
      notificationId: n!.id,
    });
    await waitFor(() => hitsOf('same').length >= 1);
    await new Promise((r) => setTimeout(r, 500));
    const dead = t.ctx.get(QueueService).queue(QUEUES.deadLetter);
    expect(await dead.getJob(`telegram__${jobId}`)).toBeUndefined();
    expect(hitsOf('same')).toHaveLength(1);
    const [row] = await db.select().from(notifications).where(eq(notifications.id, n!.id));
    expect(row?.status).toBe('sent');
  });

  it('T-213: Rich Message — bitta multipart, fayllar attach nomi bilan', async () => {
    vi.spyOn(t.ctx.get(FilesService), 'readForDelivery').mockResolvedValue({
      body: Buffer.from('FAYL-MAZMUN'),
      mime: 'application/pdf',
    });
    const before = uploads.length;
    await t.ctx.get(TelegramOutbox).enqueue({
      method: 'sendRichMessage',
      chatId: '400',
      payload: { rich_message: { blocks: [{ type: 'heading', text: 'Jurnal', size: 2 }] } },
      files: [
        { id: 'a', name: 'jurnal.pdf', attach: 'f0' },
        { id: 'b', name: 'jurnal.xlsx', attach: 'f1' },
      ],
      fallback: { text: 'Jurnal' },
    });
    await waitFor(() => calls.some((c) => c.chatId === '400'));
    const body = uploads.slice(before).join('');
    expect(body).toContain('name="f0"; filename="jurnal.pdf"');
    expect(body).toContain('name="f1"; filename="jurnal.xlsx"');
    expect(body).toContain('{"blocks":[{"type":"heading"');
    expect(calls.filter((c) => c.chatId === '400').map((c) => c.method)).toEqual([
      'sendRichMessage',
    ]);
  });

  it('T-213: kartochka rad etilsa — matn va har fayl alohida hujjat', async () => {
    vi.spyOn(t.ctx.get(FilesService), 'readForDelivery').mockResolvedValue({
      body: Buffer.from('X'),
      mime: 'application/pdf',
    });
    await t.ctx.get(TelegramOutbox).enqueue({
      method: 'sendRichMessage',
      chatId: 'oldtg',
      payload: { rich_message: { blocks: [] } },
      files: [
        { id: 'a', name: 'a.pdf', attach: 'f0' },
        { id: 'b', name: 'b.xlsx', attach: 'f1' },
      ],
      fallback: { text: 'Jurnal' },
    });
    await waitFor(() => calls.filter((c) => c.chatId === 'oldtg').length >= 4, 10_000);
    expect(calls.filter((c) => c.chatId === 'oldtg').map((c) => c.method)).toEqual([
      'sendRichMessage',
      'sendMessage',
      'sendDocument',
      'sendDocument',
    ]);
  });

  it('ADR 0012: karta `message_id`si saqlanadi, nusxa (copyMessage) uni almashtirmaydi', async () => {
    const [u] = await db
      .insert(users)
      .values({ fullName: 'Admin', phone: '+998907771234' })
      .returning();
    const [n] = await db
      .insert(notifications)
      .values({ userId: u!.id, type: 'chat_message', recipient: '700', body: 'karta' })
      .returning();
    const outbox = t.ctx.get(TelegramOutbox);
    await outbox.enqueue({
      method: 'sendMessage',
      chatId: '700',
      payload: { text: 'karta' },
      notificationId: n!.id,
    });
    await waitFor(async () => {
      const [row] = await db.select().from(notifications).where(eq(notifications.id, n!.id));
      return row?.telegramMessageId != null;
    });
    const [sent] = await db.select().from(notifications).where(eq(notifications.id, n!.id));
    await outbox.enqueue({
      method: 'copyMessage',
      chatId: '700',
      payload: { from_chat_id: '55', message_id: 9 },
      notificationId: n!.id,
    });
    await waitFor(() => calls.some((c) => c.chatId === '700' && c.method === 'copyMessage'));
    const [after] = await db.select().from(notifications).where(eq(notifications.id, n!.id));
    expect(sent!.status).toBe('sent');
    expect(after!.telegramMessageId).toBe(sent!.telegramMessageId);
  });
});
