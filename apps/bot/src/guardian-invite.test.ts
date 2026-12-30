import { botMessages } from '@lg/i18n';
import type { Update } from 'grammy/types';
import { describe, expect, it } from 'vitest';
import { createBot } from './bot.js';
import type { BotStore } from './dedupe.js';
import type { InternalApi } from './internal-api.js';

const TOKEN = '123456789:TEST_guardian_invite_bot_token';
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
  const accepted: unknown[] = [];
  const guardianCalls: unknown[] = [];
  const api: InternalApi = {
    shareContact: async () => ({ result: 'not_found' }),
    checkStatus: async () => ({ status: 'not_registered' }),
    shareGuardianContact: async (input) => (guardianCalls.push(input), { result: 'not_found' }),
    join: async () => ({ result: 'pending' }),
    decideJoin: async () => ({ toast: 'Bajarildi' }),
    selfInvite: async () => ({ result: 'not_student' }),
    chatInbox: async () => ({ status: 'skip' }),
    requestGuardianByTypedPhone: async () => ({ result: 'request_created' }),
    answerAbsence: async () => ({ status: 'gone' }),
    absenceOptions: async () => ({ students: [] }),
    sendAbsence: async () => ({ status: 'gone' }),
    confirmTelegramLogin: async () => false,
    peekJoinInvite: async () => ({ kind: null }),
    peekGuardianInvite: async (token) =>
      token === VALID ? { result: 'valid', studentName: 'Ali <Valiyev>' } : { result: 'invalid' },
    excelFile: async () => ({ status: 'skip', texts: [], buttons: [] }),
    excelAction: async () => ({ status: 'skip', texts: [], buttons: [] }),
    acceptGuardianInvite: async (input) => {
      accepted.push(input);
      if (input.phone === '+998901110000') return { result: 'own_phone' };
      return { result: 'linked', studentName: 'Ali <Valiyev>' };
    },
  };
  return { api, accepted, guardianCalls };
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

describe('T-222: ota-ona taklif havolasi', () => {
  it('havola → farzand ismi (HTML xavfsiz) va raqam tugmasi; kontakt → ulanadi, ilova tugmasi', async () => {
    const { bot, calls, accepted, guardianCalls } = setup();
    await bot.handleUpdate(start(`gi_${VALID}`));
    expect(String(calls.at(-1)?.['text'])).toContain('Ali &lt;Valiyev&gt;');
    expect(JSON.stringify(calls.at(-1)?.['reply_markup'])).toContain('request_contact');

    await bot.handleUpdate(contact('+998907770000'));
    expect(accepted).toHaveLength(1);
    expect(guardianCalls).toHaveLength(0);
    const texts = calls.map((c) => String(c['text']));
    expect(texts.some((x) => x.includes('ota-onasi sifatida ulandingiz'))).toBe(true);
    expect(JSON.stringify(calls.at(-1)?.['reply_markup'])).toContain('web_app');

    // Token bir marta ishlatiladi: keyingi kontakt — oddiy oqim
    await bot.handleUpdate(contact('+998907770000'));
    expect(accepted).toHaveLength(1);
  });

  it('eskirgan/buzuq havola → invalid xabari, API accept chaqirilmaydi', async () => {
    const { bot, calls, accepted } = setup();
    await bot.handleUpdate(start('gi_short'));
    expect(String(calls.at(-1)?.['text'])).toBe(botMessages.guardianInvite.invalid);
    await bot.handleUpdate(start(`gi_${'B'.repeat(32)}`));
    expect(String(calls.at(-1)?.['text'])).toBe(botMessages.guardianInvite.invalid);
    await bot.handleUpdate(contact('+998907770000'));
    expect(accepted).toHaveLength(0);
  });

  it('oʻquvchi oʻz raqamini ulashsa → ownPhone', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(start(`gi_${VALID}`));
    await bot.handleUpdate(contact('+998901110000'));
    expect(String(calls.at(-1)?.['text'])).toBe(botMessages.guardianInvite.ownPhone);
  });

  it('oddiy /start — taklif oqimi emas', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(start(''));
    expect(
      calls.some((c) => String(c['text']).includes(botMessages.parentOnboarding.welcomeTitle)),
    ).toBe(true);
    expect(String(calls.at(-1)?.['text'])).toBe(botMessages.join.askName);
  });
});
