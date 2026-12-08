import { botMessages } from '@lg/i18n';
import type { Update } from 'grammy/types';
import { describe, expect, it } from 'vitest';
import { createBot } from './bot.js';
import type { BotStore } from './dedupe.js';
import type { InternalApi } from './internal-api.js';

const TOKEN = '123456789:TEST_typed_phone_bot_token';
const VALID = 'A'.repeat(32);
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
    set: async (k, v) => (map.set(k, v), 'OK'),
    get: async (k) => map.get(k) ?? null,
    del: async (k) => (map.delete(k) ? 1 : 0),
  };
};

function fakeApi() {
  const accepted: { phoneVerified?: boolean; phone: string }[] = [];
  const requests: unknown[] = [];
  const guardianCalls: unknown[] = [];
  const api: InternalApi = {
    shareContact: async () => ({ result: 'not_found' }),
    checkStatus: async () => ({ status: 'not_registered' }),
    shareGuardianContact: async (input) => (guardianCalls.push(input), { result: 'not_found' }),
    linkStudent: async (input) =>
      input.phone === '+998931234567' && input.code === '123456'
        ? { result: 'linked', fullName: 'Oʻquvchi Bek' }
        : { result: 'invalid' },
    linkStudentByPhone: async () => ({ result: 'not_found' }),
    requestGuardianByTypedPhone: async (input) => (
      requests.push(input),
      { result: 'request_created' }
    ),
    confirmTelegramLogin: async () => false,
    peekGuardianInvite: async (token) =>
      token === VALID ? { result: 'valid', studentName: 'Ali <Valiyev>' } : { result: 'invalid' },
    acceptGuardianInvite: async (input) => {
      accepted.push(input);
      if (input.phone === '+998901110000') return { result: 'own_phone' };
      if (input.phone === '+998902220000') return { result: 'phone_taken' };
      return { result: 'linked', studentName: 'Ali <Valiyev>' };
    },
  };
  return { api, accepted, guardianCalls, requests };
}

let updateId = 5000;
const from = (id: number) => ({ id, is_bot: false as const, first_name: 'Ona' });
const chat = (id: number) => ({ id, type: 'private' as const, first_name: 'Ona' });
const start = (param: string, id = 42): Update => {
  const text = `/start ${param}`;
  return {
    update_id: ++updateId,
    message: {
      message_id: updateId,
      date: 1_794_000_000,
      chat: chat(id),
      from: from(id),
      text,
      entities: [{ type: 'bot_command', offset: 0, length: 6 }],
    },
  };
};
const contact = (phone: string, id = 42): Update => ({
  update_id: ++updateId,
  message: {
    message_id: updateId,
    date: 1_794_000_000,
    chat: chat(id),
    from: from(id),
    contact: { phone_number: phone, first_name: 'Ona', user_id: id },
  },
});

function setup() {
  const fake = fakeApi();
  const calls: Record<string, unknown>[] = [];
  const bot = createBot({
    env: { TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_MINIAPP_URL: 'https://app.example.uz' },
    store: memoryStore(),
    log: { error: () => undefined },
    botInfo,
    api: fake.api,
  });
  bot.api.config.use(async (_prev, _method, payload) => {
    calls.push(payload as Record<string, unknown>);
    return { ok: true, result: true } as never;
  });
  return { bot, calls, ...fake };
}

const text = (s: string, id = 42): Update => ({
  update_id: ++updateId,
  message: { message_id: updateId, date: 1_794_000_000, chat: chat(id), from: from(id), text: s },
});
const callback = (data: string, id = 42): Update => ({
  update_id: ++updateId,
  callback_query: {
    id: `cb${++updateId}`,
    from: from(id),
    chat_instance: 'i',
    message: { message_id: updateId, date: 1_794_000_000, chat: chat(id), text: 'x' },
    data,
  },
});
const T = botMessages.typedPhone;
const TYPE = botMessages.parentOnboarding.typeButton;
const lastText = (calls: Record<string, unknown>[]) => String(calls.at(-1)?.['text']);

const TYPE_CB = 'typed:start';

describe('T-223: avval raqam tekshiriladi, topilmasa — qoʻlda yozish', () => {
  it('/start — faqat «Raqamni ulashish» (yozish tugmasi yoʻq)', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(start(''));
    const markup = JSON.stringify(calls.at(-1)?.['reply_markup']);
    expect(markup).toContain('request_contact');
    expect(markup).not.toContain(TYPE);
  });

  it('raqam bazada yoʻq → «Boshqa raqamni yozish» → yozilgan raqam → faqat admin soʻrovi', async () => {
    const { bot, calls, requests, guardianCalls } = setup();
    await bot.handleUpdate(contact('+998907770001'));
    expect(JSON.stringify(calls.at(-1)?.['reply_markup'])).toContain(TYPE_CB);
    await bot.handleUpdate(callback(TYPE_CB));
    expect(lastText(calls)).toBe(T.prompt);
    await bot.handleUpdate(text('90 555 44 33'));
    // Qayta yozishni taklif qilmaydi
    const markup = JSON.stringify(calls.at(-1)?.['reply_markup']);
    expect(markup).toContain('guardian:request');
    expect(markup).not.toContain(TYPE_CB);
    await bot.handleUpdate(callback('guardian:request'));
    expect(requests).toEqual([expect.objectContaining({ phone: '+998905554433' })]);
    expect(guardianCalls).toHaveLength(1); // faqat birinchi (ulashilgan) kontakt tekshiruvi
    expect(calls.some((c) => String(c['text']).includes('administratorga yuborildi'))).toBe(true);
  });

  it('notoʻgʻri raqam → qayta soʻraladi', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(callback(TYPE_CB));
    await bot.handleUpdate(text('salom'));
    expect(lastText(calls)).toBe(T.invalid);
    await bot.handleUpdate(text('905554433'));
    expect(JSON.stringify(calls.at(-1)?.['reply_markup'])).toContain('guardian:request');
  });

  it('oʻquvchi: «Men oʻquvchiman» → raqam topilmadi → yozish → kod → ulanadi', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(text(botMessages.studentLogin.enterCodeButton));
    await bot.handleUpdate(contact('+998907770002'));
    expect(lastText(calls)).toBe(botMessages.studentLogin.promptCode);
    expect(JSON.stringify(calls.at(-1)?.['reply_markup'])).toContain(TYPE_CB);
    await bot.handleUpdate(callback(TYPE_CB));
    await bot.handleUpdate(text('93 123 45 67'));
    await bot.handleUpdate(callback('student:enter_code'));
    expect(lastText(calls)).toBe(botMessages.studentLogin.promptCode);
    await bot.handleUpdate(text('123456'));
    expect(calls.some((c) => String(c['text']).includes('Oʻquvchi Bek'))).toBe(true);
  });

  it('havola + yozilgan raqam → phoneVerified=false; birovniki → taken', async () => {
    const { bot, calls, accepted } = setup();
    await bot.handleUpdate(start(`gi_${VALID}`));
    await bot.handleUpdate(callback(TYPE_CB));
    await bot.handleUpdate(text('90 777 00 00'));
    expect(accepted).toEqual([
      expect.objectContaining({ phone: '+998907770000', phoneVerified: false }),
    ]);
    await bot.handleUpdate(start(`gi_${VALID}`));
    await bot.handleUpdate(callback(TYPE_CB));
    await bot.handleUpdate(text('+998 90 222 00 00'));
    expect(lastText(calls)).toBe(T.taken);
  });

  it('kutilmagan matn (raqam soʻralmagan) — raqam deb olinmaydi', async () => {
    const { bot, requests, accepted } = setup();
    await bot.handleUpdate(text('905554433'));
    expect(requests).toHaveLength(0);
    expect(accepted).toHaveLength(0);
  });
});
