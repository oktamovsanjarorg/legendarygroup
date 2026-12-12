import type { BotChatInboxResult } from '@lg/contracts';
import { botMessages, chatMessages } from '@lg/i18n';
import type { Message, Update } from 'grammy/types';
import { describe, expect, it } from 'vitest';
import { createBot } from './bot.js';
import type { BotStore } from './dedupe.js';
import type { InternalApi } from './internal-api.js';

const TOKEN = '123456789:TEST_bot_token_for_tests_only_x';
const botInfo = {
  id: 1,
  is_bot: true as const,
  first_name: 'LG',
  username: 'lg_test_bot',
  can_join_groups: false,
  can_read_all_group_messages: false,
  supports_inline_queries: false,
  can_connect_to_business: false,
  has_main_web_app: false,
  can_manage_bots: false,
  supports_join_request_queries: false,
  has_topics_enabled: false,
  allows_users_to_create_topics: false,
};

const memoryStore = (): BotStore => {
  const map = new Map<string, string>();
  return {
    set: async (k, v, ...opts) => {
      if (opts.includes('NX') && map.has(k)) return null;
      map.set(k, v);
      return 'OK';
    },
    get: async (k) => map.get(k) ?? null,
    del: async (k) => (map.delete(k) ? 1 : 0),
  };
};

type InboxInput = Parameters<InternalApi['chatInbox']>[0];

function setup(answer: (i: InboxInput) => BotChatInboxResult) {
  const sent: InboxInput[] = [];
  const calls: { method: string; payload: Record<string, unknown> }[] = [];
  const api = {
    chatInbox: async (i: InboxInput) => {
      sent.push(i);
      return answer(i);
    },
  } as Partial<InternalApi> as InternalApi;
  const bot = createBot({
    env: { TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_MINIAPP_URL: 'https://app.example.uz/app' },
    store: memoryStore(),
    log: { error: () => undefined },
    botInfo,
    api,
  });
  bot.api.config.use(async (_prev, method, payload) => {
    calls.push({ method, payload: payload as Record<string, unknown> });
    return { ok: true, result: true } as never;
  });
  return { bot, sent, calls };
}

let id = 5000;
const message = (extra: Partial<Message>, userId = 77): Update =>
  ({
    update_id: ++id,
    message: {
      message_id: id,
      date: 1_794_000_000,
      chat: { id: userId, type: 'private', first_name: 'Ota' },
      from: { id: userId, is_bot: false, first_name: 'Ota' },
      ...extra,
    },
  }) as Update;

describe('Bot: Xabarlar (ADR 0012, T-253)', () => {
  it('ota-ona matni — API ga, «yetkazildi» javobi asl xabarga bogʻlanadi', async () => {
    const { bot, sent, calls } = setup(() => ({ status: 'ack' }));
    await bot.handleUpdate(message({ text: 'Salom, ertaga kela olmaymiz' }));
    expect(sent[0]).toMatchObject({
      telegramId: 77,
      text: 'Salom, ertaga kela olmaymiz',
      media: null,
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.payload['text']).toBe(chatMessages.bot.delivered);
    expect(calls[0]!.payload['reply_parameters']).toEqual({ message_id: id });
  });

  it('rasm — eng katta oʻlcham va izoh; chek eslatmasi (Q-140); jim holatda javob yoʻq', async () => {
    const { bot, sent, calls } = setup((i) =>
      i.media ? { status: 'ok', receiptHint: true } : { status: 'ok' },
    );
    await bot.handleUpdate(
      message({
        caption: 'Chek',
        photo: [
          { file_id: 'small', file_unique_id: 's', width: 90, height: 90 },
          { file_id: 'big', file_unique_id: 'b', width: 900, height: 900 },
        ],
      }),
    );
    expect(sent[0]).toMatchObject({ text: 'Chek', media: { kind: 'photo', fileId: 'big' } });
    expect(calls[0]!.payload['text']).toBe(chatMessages.bot.receiptHint);
    await bot.handleUpdate(message({ text: 'yana' }));
    expect(calls).toHaveLength(1);
  });

  it('xodim kartaga Reply — «yuborildi»; stiker — qoʻllab-quvvatlanmaydi', async () => {
    const { bot, sent, calls } = setup((i) =>
      i.unsupported ? { status: 'unsupported' } : { status: 'sent', name: 'Ota 01' },
    );
    await bot.handleUpdate(
      message(
        {
          text: 'Ertaga keling',
          reply_to_message: { message_id: 500 } as Message['reply_to_message'],
        },
        88,
      ),
    );
    expect(sent[0]).toMatchObject({ telegramId: 88, replyTo: 500 });
    expect(calls[0]!.payload['text']).toBe(chatMessages.bot.sent.replace('{name}', 'Ota 01'));
    await bot.handleUpdate(message({ sticker: { file_id: 'st' } as Message['sticker'] }, 88));
    expect(calls[1]!.payload['text']).toBe(chatMessages.bot.unsupported);
  });

  it('skip — eski yoʻriqnoma; buyruq — API ga ketmaydi', async () => {
    const { bot, sent, calls } = setup(() => ({ status: 'skip' }));
    await bot.handleUpdate(message({ text: 'nimadir' }, 99));
    expect(calls[0]!.payload['text']).toContain(botMessages.unknownMessage.title);
    await bot.handleUpdate(
      message({ text: '/help', entities: [{ type: 'bot_command', offset: 0, length: 5 }] }, 99),
    );
    expect(sent).toHaveLength(1);
  });
});
