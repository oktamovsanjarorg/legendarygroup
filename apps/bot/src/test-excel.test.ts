import type { BotExcelReply } from '@lg/contracts';
import { botMessages } from '@lg/i18n';
import type { Message, Update } from 'grammy/types';
import { describe, expect, it } from 'vitest';
import { createBot } from './bot.js';
import type { BotStore } from './dedupe.js';
import type { InternalApi } from './internal-api.js';

const ID = '0195e7a0-0000-7000-8000-000000000001';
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

function memoryStore(): BotStore {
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
}

const text = (t: string, extra: Partial<BotExcelReply> = {}): BotExcelReply => ({
  status: 'reply',
  texts: [t],
  buttons: [],
  ...extra,
});
const SKIP: BotExcelReply = { status: 'skip', texts: [], buttons: [] };

function setup(o: {
  file?: BotExcelReply;
  action?: BotExcelReply;
  inbox?: 'skip' | 'ack' | 'sent';
}) {
  const files: unknown[] = [];
  const actions: unknown[] = [];
  const calls: { method: string; payload: Record<string, unknown> }[] = [];
  const api = {
    chatInbox: async () => ({ status: o.inbox ?? 'skip' }),
    excelFile: async (i: unknown) => (files.push(i), o.file ?? SKIP),
    excelAction: async (i: unknown) => (actions.push(i), o.action ?? text('ok')),
  } as Partial<InternalApi> as InternalApi;
  const bot = createBot({
    env: {
      TELEGRAM_BOT_TOKEN: '123456789:TEST_bot_token_for_tests_only_x',
      TELEGRAM_MINIAPP_URL: 'https://app.example.uz/app',
    },
    store: memoryStore(),
    log: { error: () => undefined },
    botInfo,
    api,
  });
  bot.api.config.use(async (_prev, method, payload) => {
    if (method !== 'sendChatAction' && method !== 'answerCallbackQuery')
      calls.push({ method, payload: payload as Record<string, unknown> });
    return { ok: true, result: true } as never;
  });
  return { bot, files, actions, calls };
}

let id = 9000;
const from = { id: 77, is_bot: false, first_name: 'Ustoz' };
const chat = { id: 77, type: 'private' as const, first_name: 'Ustoz' };
const message = (extra: Partial<Message>): Update =>
  ({
    update_id: ++id,
    message: { message_id: id, date: 1_794_000_000, chat, from, ...extra },
  }) as Update;
const document = (file_name: string, extra: Partial<Message> = {}) =>
  message({
    document: { file_id: 'F1', file_unique_id: 'u', file_name, file_size: 2048 },
    ...extra,
  });
const press = (data: string): Update =>
  ({
    update_id: ++id,
    callback_query: {
      id: String(id),
      from,
      chat_instance: '1',
      data,
      message: { message_id: 5, date: 1_794_000_000, chat, text: 'eski' },
    },
  }) as Update;

describe('T-584 bot: Excel fayl', () => {
  it('xodimning .xlsx fayli API ga ketadi, javob HTML va tugmalar bilan', async () => {
    const buttons = [
      [{ text: '✅ Saqlash', data: `xl:save:${ID}` }],
      [{ text: 'Ilovada', url: 'https://app.example.uz/app?startapp=imp_1' }],
    ];
    const { bot, files, calls } = setup({ file: text('📊 <b>9-A</b>', { buttons }) });
    await bot.handleUpdate(document('21-dekabr.xlsx'));
    expect(files).toEqual([
      { telegramId: 77, fileId: 'F1', fileName: '21-dekabr.xlsx', fileSize: 2048 },
    ]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.payload).toMatchObject({ text: '📊 <b>9-A</b>', parse_mode: 'HTML' });
    const markup = calls[0]?.payload['reply_markup'] as { inline_keyboard: object[][] };
    expect(markup.inline_keyboard.flat()).toEqual([
      { text: '✅ Saqlash', callback_data: `xl:save:${ID}` },
      { text: 'Ilovada', web_app: { url: 'https://app.example.uz/app?startapp=imp_1' } },
    ]);
  });

  it('ota-ona fayli yozishmaga; Reply va boshqa turdagi fayl — avvalgidek', async () => {
    const parent = setup({ inbox: 'ack' });
    await parent.bot.handleUpdate(document('baho.xlsx'));
    expect(parent.files).toEqual([]);
    const staff = setup({});
    await staff.bot.handleUpdate(document('reja.pdf'));
    const reply_to_message = { message_id: 3, date: 1, chat } as never;
    await staff.bot.handleUpdate(document('baho.xlsx', { reply_to_message }));
    expect(staff.files).toEqual([]);
    // Xodim emas (`skip`) — odatdagi yoʻriqnoma
    await staff.bot.handleUpdate(document('baho.xlsx'));
    expect(staff.files).toHaveLength(1);
    expect(staff.calls.at(-1)?.payload['text']).toContain(botMessages.receiptUploadHelp.title);
  });

  it('tugma: asl xabar oʻzgaradi; uzun natija bir nechta xabar, tugmalar oxirgisida', async () => {
    const buttons = [[{ text: 'PDF', data: `xl:files:${ID}` }]];
    const { bot, actions, calls } = setup({ action: { ...text(''), texts: ['a', 'b'], buttons } });
    await bot.handleUpdate(press(`xl:save:${ID}`));
    expect(actions).toEqual([{ telegramId: 77, importId: ID, action: 'save' }]);
    expect(calls.map((c) => [c.method, c.payload['text'], 'reply_markup' in c.payload])).toEqual([
      ['editMessageText', 'a', false],
      ['sendMessage', 'b', true],
    ]);
    await bot.handleUpdate(press(`xl:group:${ID}:all`));
    expect(actions.at(-1)).toMatchObject({ action: 'group', arg: 'all' });
  });

  it('soʻralgan sana: keyingi matn shuniki, bir marta; buyruq — fikridan qaytdi', async () => {
    const ask = { importId: ID, field: 'date' as const };
    const { bot, actions } = setup({ action: text('Sana?', { ask }) });
    await bot.handleUpdate(press(`xl:ask:${ID}:date`));
    await bot.handleUpdate(message({ text: '21.12.2026' }));
    expect(actions.at(-1)).toEqual({
      telegramId: 77,
      importId: ID,
      action: 'text',
      arg: 'date',
      text: '21.12.2026',
    });
    const entities = [{ type: 'bot_command' as const, offset: 0, length: 5 }];
    await bot.handleUpdate(message({ text: '/help', entities }));
    await bot.handleUpdate(message({ text: 'salom' }));
    expect(actions).toHaveLength(2);
  });
});
