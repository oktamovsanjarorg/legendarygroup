import type { BotExcelResult } from '@lg/contracts';
import { botMessages as t } from '@lg/i18n';
import type { Update } from 'grammy/types';
import { describe, expect, it } from 'vitest';
import { createBot } from './bot.js';
import type { BotStore } from './dedupe.js';
import type { InternalApi } from './internal-api.js';

const TOKEN = '123456789:TEST_bot_token_for_tests_only_x';
const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';
const IMP = '33333333-3333-4333-8333-333333333333';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const store = (): BotStore => {
  const map = new Map<string, string>();
  return {
    set: async (k, v, ...opts) =>
      opts.includes('NX') && map.has(k) ? null : (map.set(k, v), 'OK'),
    get: async (k) => map.get(k) ?? null,
    del: async (k) => (map.delete(k) ? 1 : 0),
  };
};

/** 77 — ikki testli ustoz, 78 — bitta testli, 79 — testsiz; boshqalar — ustoz emas. */
function fakeApi(seen: unknown[]): InternalApi {
  const excelImport = async (input: {
    telegramId: number;
    telegramFileId: string;
    testId?: string;
  }): Promise<BotExcelResult> => {
    seen.push(input);
    const ready: BotExcelResult = { status: 'ready', importId: IMP, testTitle: 'Unit 1' };
    if (input.telegramId === 79) return { status: 'no_tests' };
    if (input.telegramId === 78 || input.testId) return ready;
    if (input.telegramId === 77)
      return {
        status: 'choose',
        tests: [
          { id: T1, title: 'Unit 1', groupName: 'IELTS', date: '2026-12-01' },
          { id: T2, title: 'Unit 2', groupName: 'IELTS', date: '2026-12-02' },
        ],
      };
    return { status: 'not_teacher' };
  };
  return {
    shareContact: async () => ({ result: 'not_found' }),
    checkStatus: async () => ({ status: 'not_registered' }),
    shareGuardianContact: async () => ({ result: 'not_found' }),
    linkStudent: async () => ({ result: 'invalid' }),
    confirmTelegramLogin: async () => false,
    excelImport,
  };
}

function setup() {
  const calls: { method: string; payload: Record<string, unknown> }[] = [];
  const seen: unknown[] = [];
  const bot = createBot({
    env: { TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_MINIAPP_URL: 'https://app.example.uz/app' },
    store: store(),
    log: { error: () => undefined },
    botInfo: {
      id: 1,
      is_bot: true,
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
    },
    api: fakeApi(seen),
  });
  bot.api.config.use(async (_prev, method, payload) => {
    calls.push({ method, payload: payload as Record<string, unknown> });
    return { ok: true, result: true } as never;
  });
  return { bot, calls, seen };
}

let id = 5000;
const doc = (userId: number, mime = XLSX, name = 'natija.xlsx'): Update => ({
  update_id: ++id,
  message: {
    message_id: id,
    date: 1_794_000_000,
    chat: { id: userId, type: 'private', first_name: 'U' },
    from: { id: userId, is_bot: false, first_name: 'U' },
    document: { file_id: `F-${userId}`, file_unique_id: 'u', mime_type: mime, file_name: name },
  },
});
const press = (userId: number, data: string): Update => ({
  update_id: ++id,
  callback_query: {
    id: String(id),
    chat_instance: 'c',
    from: { id: userId, is_bot: false, first_name: 'U' },
    data,
    message: {
      message_id: 1,
      date: 1_794_000_000,
      chat: { id: userId, type: 'private', first_name: 'U' },
      text: t.excelImport.choose,
    },
  },
});

const texts = (calls: { method: string; payload: Record<string, unknown> }[]) =>
  calls.filter((c) => c.method === 'sendMessage').map((c) => String(c.payload['text']));

describe('B-04: Excel botga (T-302)', () => {
  it('bitta test — darhol «Koʻrib chiqish» (imp_<importId>)', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(doc(78));
    expect(texts(calls)[0]).toContain('«Unit 1»');
    expect(JSON.stringify(calls[0]?.payload['reply_markup'])).toContain(
      `https://t.me/lg_test_bot/app?startapp=imp_${IMP}`,
    );
  });

  it('bir nechta test — tanlash, bosilgach oʻsha fayl va test bilan', async () => {
    const { bot, calls, seen } = setup();
    await bot.handleUpdate(doc(77));
    expect(texts(calls)[0]).toBe(t.excelImport.choose);
    expect(JSON.stringify(calls[0]?.payload['reply_markup'])).toContain(`xlt:${T2}`);
    await bot.handleUpdate(press(77, `xlt:${T2}`));
    expect(seen.at(-1)).toEqual({ telegramId: 77, telegramFileId: 'F-77', testId: T2 });
    expect(texts(calls).at(-1)).toContain('«Unit 1»');
  });

  it('fayl eslab qolinmagan (eskirgan) — qayta yuborish soʻraladi', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(press(77, `xlt:${T1}`));
    expect(texts(calls)).toEqual([t.excelImport.expired]);
  });

  it('testsiz ustoz — avval test yaratish', async () => {
    const { bot, calls } = setup();
    await bot.handleUpdate(doc(79));
    expect(texts(calls)).toEqual([t.excelImport.noTests]);
  });

  it('ustoz emas yoki Excel emas — toʻlov cheki yoʻriqnomasi (avvalgidek)', async () => {
    const { bot, calls, seen } = setup();
    await bot.handleUpdate(doc(42));
    await bot.handleUpdate(doc(77, 'application/pdf', 'chek.pdf'));
    expect(texts(calls).every((x) => x.includes(t.receiptUploadHelp.title))).toBe(true);
    expect(seen).toHaveLength(1);
  });
});
