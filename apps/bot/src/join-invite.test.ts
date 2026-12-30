import { botMessages } from '@lg/i18n';
import type { Update } from 'grammy/types';
import { describe, expect, it } from 'vitest';
import { createBot } from './bot.js';
import type { BotStore } from './dedupe.js';
import type { InternalApi } from './internal-api.js';

/** T-558: oʻquvchi (`st_`) va guruh (`g_`) havolasi. */
const STUDENT = 'S'.repeat(32);
const GROUP = 'G'.repeat(32);
const T = botMessages.joinInvite;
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

type Join = InternalApi['join'];

function setup(result: Awaited<ReturnType<Join>> = { result: 'pending' }, linked = false) {
  const joins: Parameters<Join>[0][] = [];
  const calls: Record<string, unknown>[] = [];
  const api: InternalApi = {
    shareContact: async () => ({ result: 'not_found' }),
    checkStatus: async () =>
      linked
        ? { status: 'linked', role: 'teacher', fullName: 'Ustoz' }
        : { status: 'not_registered' },
    shareGuardianContact: async () => ({ result: 'not_found' }),
    join: async (input) => (joins.push(input), result),
    decideJoin: async () => ({ toast: 'Bajarildi' }),
    selfInvite: async () => ({ result: 'ok', url: 'https://t.me/lg_test_bot?start=gi_X' }),
    peekJoinInvite: async (token) =>
      token === STUDENT
        ? { kind: 'student', name: 'Ali <Valiyev>' }
        : token === GROUP
          ? { kind: 'group', name: '9-A <mat>' }
          : { kind: null },
    chatInbox: async () => ({ status: 'skip' }),
    requestGuardianByTypedPhone: async () => ({ result: 'request_created' }),
    answerAbsence: async () => ({ status: 'gone' }),
    absenceOptions: async () => ({ students: [] }),
    sendAbsence: async () => ({ status: 'gone' }),
    confirmTelegramLogin: async () => false,
    peekGuardianInvite: async () => ({ result: 'invalid' }),
    excelFile: async () => ({ status: 'skip', texts: [], buttons: [] }),
    excelAction: async () => ({ status: 'skip', texts: [], buttons: [] }),
    acceptGuardianInvite: async () => ({ result: 'invalid' }),
  };
  const bot = createBot({
    env: {
      TELEGRAM_BOT_TOKEN: '123456789:TEST_join_invite_bot_token',
      TELEGRAM_MINIAPP_URL: 'https://app.example.uz',
    },
    store: memoryStore(),
    log: { error: () => undefined },
    botInfo,
    api,
  });
  bot.api.config.use(async (_prev, method, payload) => {
    calls.push({ ...(payload as Record<string, unknown>), _method: method });
    return { ok: true, result: true } as never;
  });
  const texts = () => calls.map((c) => String(c['text'] ?? c['caption']));
  return { bot, calls, joins, texts };
}

let updateId = 9000;
const base = () => ({
  message_id: ++updateId,
  date: 1_794_000_000,
  chat: { id: 42, type: 'private' as const, first_name: 'Ali' },
  from: { id: 42, is_bot: false as const, first_name: 'Ali' },
});
const start = (param: string): Update => ({
  update_id: ++updateId,
  message: {
    ...base(),
    text: `/start ${param}`,
    entities: [{ type: 'bot_command', offset: 0, length: 6 }],
  },
});
const text = (s: string): Update => ({ update_id: ++updateId, message: { ...base(), text: s } });
const contact = (phone: string): Update => ({
  update_id: ++updateId,
  message: { ...base(), contact: { phone_number: phone, first_name: 'Ali', user_id: 42 } },
});

describe('T-558: oʻquvchi havolasi', () => {
  it('ism soʻralmaydi (HTML xavfsiz), raqam → soʻrov havola bilan ketadi', async () => {
    const { bot, calls, joins, texts } = setup({ result: 'linked', fullName: 'Ali Valiyev' });
    await bot.handleUpdate(start(`st_${STUDENT}`));
    expect(texts()).toEqual([T.student.replace('{name}', 'Ali &lt;Valiyev&gt;')]);
    expect(JSON.stringify(calls[0]?.['reply_markup'])).toContain('request_contact');
    await bot.handleUpdate(contact('+998907770001'));
    expect(joins).toEqual([
      expect.objectContaining({
        fullName: 'Ali <Valiyev>',
        phone: '+998907770001',
        phoneVerified: true,
        inviteToken: STUDENT,
      }),
    ]);
    // Ulandi — havola unutiladi
    await bot.handleUpdate(contact('+998907770001'));
    expect(joins[1]).not.toHaveProperty('inviteToken');
  });

  it('raqam mos kelmadi → boshqa raqam yozsa ham havola yoʻqolmaydi', async () => {
    const { bot, joins } = setup();
    await bot.handleUpdate(start(`st_${STUDENT}`));
    await bot.handleUpdate(contact('+998907770001'));
    await bot.handleUpdate(contact('+998907770002'));
    expect(joins.map((j) => j.inviteToken)).toEqual([STUDENT, STUDENT]);
  });

  it('allaqachon ulangan odam (ustoz sinab koʻrdi) — oddiy salom, soʻrov yoʻq', async () => {
    const { bot, joins, texts } = setup(undefined, true);
    await bot.handleUpdate(start(`st_${STUDENT}`));
    expect(texts()[0]).toContain('Ustoz');
    expect(joins).toHaveLength(0);
  });
});

describe('T-558: guruh havolasi', () => {
  it('guruh nomi → ism → raqam → soʻrov havola bilan', async () => {
    const { bot, joins, texts } = setup();
    await bot.handleUpdate(start(`g_${GROUP}`));
    expect(texts()).toEqual([
      T.group.replace('{group}', '9-A &lt;mat&gt;'),
      botMessages.join.askName,
    ]);
    await bot.handleUpdate(text('Dilnura Allayarova'));
    await bot.handleUpdate(contact('+998907770003'));
    expect(joins).toEqual([
      expect.objectContaining({ fullName: 'Dilnura Allayarova', inviteToken: GROUP }),
    ]);
  });

  it.each(['st_short', `g_${'X'.repeat(32)}`])(
    'eskirgan yoki buzuq havola (%s) → xabar va havolasiz yoʻl',
    async (param) => {
      const { bot, joins, texts } = setup();
      await bot.handleUpdate(start(param));
      expect(texts()).toEqual([T.invalid, botMessages.join.askName]);
      await bot.handleUpdate(text('Dilnura Allayarova'));
      await bot.handleUpdate(contact('+998907770003'));
      expect(joins[0]).not.toHaveProperty('inviteToken');
    },
  );
});

describe('T-558: «Ota-onangizni ulang»', () => {
  it('havola bilan birga QR rasm keladi', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate({
      update_id: ++updateId,
      callback_query: {
        id: 'cb1',
        from: { id: 42, is_bot: false, first_name: 'Ali' },
        chat_instance: 'i',
        message: { ...base(), text: 'x' },
        data: 'inv:me',
      },
    });
    const photo = calls.find((c) => c['_method'] === 'sendPhoto');
    expect(photo?.['photo']).toBeDefined();
    expect(String(photo?.['caption'])).toContain('https://t.me/lg_test_bot?start=gi_X');
    expect(JSON.stringify(photo?.['reply_markup'])).toContain('t.me/share/url');
  });
});
