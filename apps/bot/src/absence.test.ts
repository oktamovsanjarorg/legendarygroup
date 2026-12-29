import type { BotAbsenceAnswerResult, BotAbsenceOptionsResult } from '@lg/contracts';
import { botMessages } from '@lg/i18n';
import type { Update } from 'grammy/types';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBot } from './bot.js';
import type { BotStore } from './dedupe.js';
import type { InternalApi } from './internal-api.js';

const t = botMessages.absence;
const ASK = '01a2b434-8b41-7b91-bfaf-51a27e28dbfe';
const KID = '01a2b434-8b41-7b91-bfaf-51a27e28dbf0';
const KID2 = '01a2b434-8b41-7b91-bfaf-51a27e28dbf1';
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

interface Call {
  method: string;
  payload: {
    text?: string;
    message_id?: number;
    reply_markup?: { inline_keyboard?: { text: string; callback_data?: string }[][] };
  };
}

const student = (id: string, fullName: string, self = false) => ({
  id,
  fullName,
  self,
  days: [
    { date: '2026-12-28', lessons: [{ startTime: '15:00', groupName: '9-A' }], reason: null },
    { date: '2026-12-30', lessons: [{ startTime: '15:00', groupName: '9-A' }], reason: 'Kasal' },
  ],
});

let calls: Call[];
let requests: Record<string, unknown>[];
let inbox: number;
let answer: BotAbsenceAnswerResult['status'];
let fail: boolean;
let errors: number;
let notice: 'saved' | 'late' | 'gone';
let options: BotAbsenceOptionsResult;
let send: (u: Partial<Update>) => Promise<void>;
let id = 9000;

beforeEach(() => {
  calls = [];
  requests = [];
  inbox = 0;
  answer = 'saved';
  notice = 'saved';
  fail = false;
  errors = 0;
  options = { students: [student(KID, 'Sardor Karimov')] };
  const api: Partial<InternalApi> = {
    answerAbsence: async (i) => {
      if (fail) throw new Error('API javob bermadi');
      requests.push(i);
      return { status: answer };
    },
    absenceOptions: async () => options,
    sendAbsence: async (i) => {
      requests.push(i);
      return { status: notice };
    },
    chatInbox: async () => {
      inbox += 1;
      return { status: 'ack' };
    },
  };
  const bot = createBot({
    env: {
      TELEGRAM_BOT_TOKEN: '123456789:TEST_bot_token_for_tests_only_x',
      TELEGRAM_MINIAPP_URL: 'https://app.example.uz/app',
    },
    store: memoryStore(),
    log: { error: () => (errors += 1) },
    botInfo,
    api: api as InternalApi,
  });
  bot.api.config.use(async (_prev, method, payload) => {
    calls.push({ method, payload: payload as Call['payload'] });
    return { ok: true, result: true } as never;
  });
  send = (u) => bot.handleUpdate({ update_id: ++id, ...u } as Update);
});

afterEach(() => expect(errors).toBe(fail ? 1 : 0));

const from = { id: 77, is_bot: false, first_name: 'Ona' };
const chat = { id: 77, type: 'private' as const, first_name: 'Ona' };
const text = (value: string) =>
  send({
    message: {
      message_id: ++id,
      date: 1_794_000_000,
      chat,
      from,
      text: value,
      ...(value.startsWith('/')
        ? { entities: [{ type: 'bot_command' as const, offset: 0, length: value.length }] }
        : {}),
    },
  });
const press = (data: string, body = 'Davomat: Darsga kelmadi\nNega kelmadi?') =>
  send({
    callback_query: {
      id: String(++id),
      from,
      chat_instance: 'x',
      data,
      message: { message_id: 500, date: 1_794_000_000, chat, text: body },
    },
  });
const last = (method: string) => calls.filter((c) => c.method === method).at(-1)?.payload;
const buttons = (p: Call['payload'] | undefined) => p?.reply_markup?.inline_keyboard?.flat() ?? [];

describe('Bot: «Nega kelmadi?» javobi (BR-31a)', () => {
  it('«Kasal» — API ga; tugmalar oʻrnida «Rahmat, ustozga yetkazildi»', async () => {
    await press(`abr:${ASK}:s`);
    expect(requests).toEqual([{ telegramId: 77, askId: ASK, kind: 'sick' }]);
    const edit = last('editMessageText');
    expect(edit?.text).toContain('Nega kelmadi?');
    expect(edit?.text).toContain('Rahmat, ustozga yetkazildi');
    expect(edit?.reply_markup).toBeUndefined();
  });

  it('«Boshqa» — keyingi xabar sabab boʻladi (yozishmaga tushmaydi), undan keyingisi — yoʻq', async () => {
    await press(`abr:${ASK}:o`);
    expect(requests).toEqual([]);
    expect(last('sendMessage')?.text).toBe(t.askText);
    await text('Toʻyga ketgan edik');
    expect(requests).toEqual([
      { telegramId: 77, askId: ASK, kind: 'other', text: 'Toʻyga ketgan edik' },
    ]);
    expect(last('sendMessage')?.text).toContain(t.thanks);
    expect(last('editMessageReplyMarkup')?.message_id).toBe(500);
    expect(inbox).toBe(0);
    await text('Ertaga dars bormi?');
    expect(inbox).toBe(1);
  });

  it('«Boshqa»dan keyin fikridan qaytib «Kasal» bossa — keyingi xabari oddiy yozishma', async () => {
    await press(`abr:${ASK}:o`);
    await press(`abr:${ASK}:s`);
    await text('Salom');
    expect(requests).toHaveLength(1);
    expect(inbox).toBe(1);
  });

  it('T-544: API javob bermasa — jim qolmaydi, xato aytiladi; qayta yozilgan sabab yoʻqolmaydi', async () => {
    await press(`abr:${ASK}:o`);
    fail = true;
    await text('Toʻyda edik');
    expect(last('sendMessage')?.text).toBe(botMessages.error);
    expect(errors).toBe(1);
    [fail, errors] = [false, 0];
    await text('Toʻyda edik');
    expect(requests).toEqual([{ telegramId: 77, askId: ASK, kind: 'other', text: 'Toʻyda edik' }]);
    expect(inbox).toBe(0);
  });

  it('T-544: ikki farzand — biriga tugma bosilsa, ikkinchisining kutilayotgan sababi qoladi', async () => {
    await press(`abr:${ASK}:o`);
    await press(`abr:${KID2}:s`);
    await text('Toʻyda edik');
    expect(requests.at(-1)).toEqual({
      telegramId: 77,
      askId: ASK,
      kind: 'other',
      text: 'Toʻyda edik',
    });
  });

  it('davomat tuzatilgan yoki begona soʻrov — «rahmat» deyilmaydi', async () => {
    answer = 'closed';
    await press(`abr:${ASK}:f`);
    expect(last('editMessageText')?.text).toContain(t.closed);
    answer = 'gone';
    await press(`abr:${ASK}:f`);
    expect(last('editMessageText')?.text).toContain(t.gone);
    expect(last('editMessageText')?.text).not.toContain(t.thanks);
  });
});

describe('Bot: «Darsga kelolmayman» (FR-ATT-7)', () => {
  it('bitta farzand — darhol kunlar → sabab → tasdiq; tugma maʼlumoti 64 baytdan oshmaydi', async () => {
    await text('/kelolmayman');
    const days = buttons(last('sendMessage'));
    expect(days.map((b) => b.text)).toEqual(['28-dekabr, 15:00', '30-dekabr, 15:00 ✅']);
    await press(days[0]?.callback_data ?? '');
    const reasons = buttons(last('editMessageText'));
    expect(reasons.map((b) => b.text)).toEqual(['Kasal', 'Oilaviy sabab', 'Boshqa', t.otherDay]);
    for (const b of [...days, ...reasons])
      expect(Buffer.byteLength(b.callback_data ?? '')).toBeLessThanOrEqual(64);
    await press(reasons[1]?.callback_data ?? '');
    expect(requests).toEqual([
      { telegramId: 77, studentId: KID, date: '2026-12-28', kind: 'family' },
    ]);
    expect(last('editMessageText')?.text).toBe(
      '✅ Rahmat, ustozga yetkazildi.\n28-dekabr: Sardor Karimov darsga kelmaydi. Sababi: Oilaviy sabab',
    );
  });

  it('bir nechta farzand — avval kim; «Boshqa» — oʻz soʻzi bilan', async () => {
    options = { students: [student(KID, 'Sardor'), student(KID2, 'Laylo')] };
    await press('abs');
    expect(buttons(last('sendMessage')).map((b) => b.text)).toEqual(['Sardor', 'Laylo']);
    await press(`abp:${KID2}`);
    expect(last('editMessageText')?.text).toBe('Laylo qaysi kuni darsga kelolmaydi?');
    await press(`abk:${KID2}:20261228:o`);
    await text('Olimpiada');
    expect(requests).toEqual([
      { telegramId: 77, studentId: KID2, date: '2026-12-28', kind: 'other', text: 'Olimpiada' },
    ]);
    expect(last('sendMessage')?.text).toContain('Sababi: Olimpiada');
  });

  it('oʻquvchi — «siz» bilan; dars boshlangan — tushuntiriladi; xodim — rad', async () => {
    options = { students: [student(KID, 'Sardor', true)] };
    await press('abs');
    expect(last('sendMessage')?.text).toBe(t.whichDaySelf);
    notice = 'late';
    await press(`abk:${KID}:20261228:s`);
    expect(last('editMessageText')?.text).toBe(t.late);
    options = { students: [] };
    await press('abs');
    expect(last('sendMessage')?.text).toBe(t.notForStaff);
  });
});
