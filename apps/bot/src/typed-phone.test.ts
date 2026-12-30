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
  const joins: { fullName: string; phone: string; phoneVerified: boolean }[] = [];
  const api: InternalApi = {
    shareContact: async () => ({ result: 'not_found' }),
    checkStatus: async (id) =>
      id === 55
        ? { status: 'linked', role: 'student', fullName: 'Jasur Bek' }
        : id === 66
          ? { status: 'rejected' }
          : id === 67
            ? { status: 'rejected', rejectReason: 'Raqam & ism mos emas' }
            : { status: 'not_registered' },
    shareGuardianContact: async (input) => (guardianCalls.push(input), { result: 'not_found' }),
    join: async (input) => {
      joins.push(input);
      if (input.phone === '+998935556677') return { result: 'linked', fullName: 'Malika Karimova' };
      if (input.phone === '+998935550000') return { result: 'in_use' };
      if (input.phone === '+998935557777')
        return { result: 'guardian_linked', children: ['Aziz <K>', 'Aziza K'] };
      return { result: 'pending' };
    },
    decideJoin: async (_tg, data) =>
      data === 'jr:ok' || data === 'jf:ok'
        ? { toast: 'Bajarildi', result: '✅ ONA-A guruhiga qoʻshildi — Sherzod, 10:15' }
        : data === 'jr:deny'
          ? { toast: 'Bu guruh sizniki emas' }
          : {
              toast: 'Allaqachon bajarilgan: Sherzod',
              result: 'ℹ️ Allaqachon bajarilgan: Sherzod',
            },
    selfInvite: async (tg) =>
      tg === 42
        ? { result: 'ok', url: 'https://t.me/lg_test_bot?start=gi_X' }
        : { result: 'not_student' },
    chatInbox: async () => ({ status: 'skip' }),
    requestGuardianByTypedPhone: async (input) => (
      requests.push(input),
      { result: 'request_created' }
    ),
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
      if (input.phone === '+998902220000') return { result: 'phone_taken' };
      return { result: 'linked', studentName: 'Ali <Valiyev>' };
    },
  };
  return { api, accepted, guardianCalls, requests, joins };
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
  bot.api.config.use(async (_prev, method, payload) => {
    calls.push({ ...(payload as Record<string, unknown>), _method: method });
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
    message: {
      message_id: updateId,
      date: 1_794_000_000,
      chat: chat(id),
      text: '🆕 Yangi oʻquvchi: Ali',
      entities: [{ type: 'bold', offset: 0, length: 5 }],
    },
    data,
  },
});
const T = botMessages.typedPhone;
const TYPE = botMessages.parentOnboarding.typeButton;
const lastText = (calls: Record<string, unknown>[]) =>
  String(calls.at(-1)?.['text'] ?? calls.at(-1)?.['caption']);

const TYPE_CB = 'typed:start';
const J = botMessages.join;
const NAME = 'Dilnura Allayarova';

describe('T-229: havolasiz — oʻquvchi: ism → raqam → ustoz', () => {
  it('/start → ism soʻraladi; ism → raqam tugmasi (yozish yoʻq)', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(start(''));
    expect(lastText(calls)).toBe(J.askName);
    await bot.handleUpdate(text('Dilnura'));
    expect(lastText(calls)).toBe(J.badName);
    await bot.handleUpdate(text(NAME));
    expect(lastText(calls)).toContain(NAME);
    const markup = JSON.stringify(calls.at(-1)?.['reply_markup']);
    expect(markup).toContain('request_contact');
    expect(markup).not.toContain(TYPE);
  });

  it('T-580: rad etilgan soʻrov — sababi boʻlsa yoziladi, boʻlmasa boʻsh «Sabab:» chiqmaydi', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(start('', 66));
    expect(lastText(calls)).not.toMatch(/Sabab|[{}]/);
    await bot.handleUpdate(start('', 67));
    expect(lastText(calls)).toContain('Raqam & ism mos emas');
  });

  it('raqam topilmadi → ustozga soʻrov (Telegram raqami) + «Boshqa raqamni yozish»', async () => {
    const { bot, calls, joins, guardianCalls } = setup();
    await bot.handleUpdate(start(''));
    await bot.handleUpdate(text(NAME));
    await bot.handleUpdate(contact('+998907770001'));
    expect(guardianCalls).toEqual([expect.objectContaining({ createRequest: false })]);
    expect(joins).toEqual([
      {
        telegramId: 42,
        username: undefined,
        fullName: NAME,
        phone: '+998907770001',
        phoneVerified: true,
      },
    ]);
    expect(lastText(calls)).toBe(J.pending);
    expect(JSON.stringify(calls.at(-1)?.['reply_markup'])).toContain(TYPE_CB);
  });

  it('«Boshqa raqamni yozish» → yozilgan raqam → soʻrov phoneVerified=false', async () => {
    const { bot, calls, joins } = setup();
    await bot.handleUpdate(start(''));
    await bot.handleUpdate(text(NAME));
    await bot.handleUpdate(contact('+998907770001'));
    await bot.handleUpdate(callback(TYPE_CB));
    expect(lastText(calls)).toBe(T.prompt);
    await bot.handleUpdate(text('salom'));
    expect(lastText(calls)).toBe(T.invalid);
    await bot.handleUpdate(text('90 555 44 33'));
    expect(joins.at(-1)).toMatchObject({ phone: '+998905554433', phoneVerified: false });
    expect(lastText(calls)).toBe(J.pendingTyped);
  });

  it('raqam ismdan oldin kelsa — avval ism, keyin oʻsha raqam bilan soʻrov', async () => {
    const { bot, calls, joins } = setup();
    await bot.handleUpdate(contact('+998935556677'));
    expect(lastText(calls)).toBe(J.askName);
    await bot.handleUpdate(text(NAME));
    expect(joins).toEqual([
      expect.objectContaining({ phone: '+998935556677', phoneVerified: true }),
    ]);
    expect(calls.some((c) => String(c['text']).includes('Malika Karimova'))).toBe(true);
    // Ota-onani ulash xabari API'dan alohida keladi (ulangan boʻlsa — kelmaydi)
    expect(JSON.stringify(calls.at(-1)?.['reply_markup'])).not.toContain('inv:me');
  });

  it('T-231: raqam farzandlarniki, ism boshqa → ota-ona sifatida ulandi, farzandlar roʻyxati', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(start(''));
    await bot.handleUpdate(text('Gulnora Karimova'));
    await bot.handleUpdate(contact('+998935557777'));
    const msg = calls.find((c) => String(c['text']).includes('ota-ona sifatida'));
    expect(String(msg?.['text'])).toContain('• Aziz &lt;K&gt;\n• Aziza K');
  });

  it('oʻquvchi boshqa Telegramda → inUse', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(start(''));
    await bot.handleUpdate(text(NAME));
    await bot.handleUpdate(contact('+998935550000'));
    expect(lastText(calls)).toBe(botMessages.join.inUse);
  });

  it('ustoz kartasi: darhol javob, karta tahrirlanadi (tugmalar yoʻq, «Ilovani ochish» bor); ikkinchi bosish — «Allaqachon bajarilgan»', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(callback('jr:ok', 77));
    // answerCallbackQuery API javobini kutmasdan — tahrirdan oldin
    const methods = calls.map((c) => c['_method']);
    expect(methods.indexOf('answerCallbackQuery')).toBeLessThan(methods.indexOf('editMessageText'));
    const edit = calls.find((c) => c['_method'] === 'editMessageText');
    expect(edit?.['text']).toBe(
      '🆕 Yangi oʻquvchi: Ali\n\n✅ ONA-A guruhiga qoʻshildi — Sherzod, 10:15',
    );
    const rows = (edit?.['reply_markup'] as { inline_keyboard: { text: string }[][] })
      .inline_keyboard;
    expect(rows.flat().map((b) => b.text)).toEqual([botMessages.openApp]);
    calls.length = 0;
    await bot.handleUpdate(callback('jr:old', 77));
    expect(calls.find((c) => c['_method'] === 'editMessageText')?.['text']).toBe(
      '🆕 Yangi oʻquvchi: Ali\n\nℹ️ Allaqachon bajarilgan: Sherzod',
    );
  });

  it('rad etilgan (ruxsat yoʻq) — karta oʻzgarmaydi, sabab yoziladi', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(callback('jr:deny', 77));
    expect(calls.some((c) => c['_method'] === 'editMessageText')).toBe(false);
    expect(calls.find((c) => c['_method'] === 'sendMessage')?.['text']).toBe(
      'Bu guruh sizniki emas',
    );
  });

  it('T-232: «Bekor qilish» (jf:) ham shu yoʻl bilan — toast va natija', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(callback('jf:ok', 77));
    expect(calls.find((c) => c['_method'] === 'answerCallbackQuery')).toBeDefined();
    expect(calls.some((c) => c['_method'] === 'editMessageText')).toBe(true);
  });

  it('«Ota-onangizni ulang» → havola va «Ota-onamga yuborish»; oʻquvchi emas — xabar', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(callback('inv:me'));
    expect(lastText(calls)).toContain('https://t.me/lg_test_bot?start=gi_X');
    expect(JSON.stringify(calls.at(-1)?.['reply_markup'])).toContain('t.me/share/url');
    await bot.handleUpdate(callback('inv:me', 43));
    expect(lastText(calls)).toBe(J.notStudent);
  });

  it('ulangan oʻquvchi /start → salom + «Ota-onangizni ulang»', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(start('', 55));
    expect(JSON.stringify(calls.at(-1)?.['reply_markup'])).toContain('inv:me');
  });

  it('havola + yozilgan raqam → ota-ona (phoneVerified=false); birovniki → taken', async () => {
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

  it('kutilmagan matn (hech narsa soʻralmagan) — soʻrov emas', async () => {
    const { bot, joins, accepted } = setup();
    await bot.handleUpdate(text('905554433'));
    expect(joins).toHaveLength(0);
    expect(accepted).toHaveLength(0);
  });
});
