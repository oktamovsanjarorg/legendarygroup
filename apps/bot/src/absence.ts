import {
  ABSENCE_REASON_KINDS,
  ABSENCE_REASON_TEXT_MAX,
  type AbsenceReasonKind,
  type BotAbsenceOptionsResult,
} from '@lg/contracts';
import { absenceMessages, absenceReasonText, botMessages, formatDate } from '@lg/i18n';
import { type Bot, type Context, InlineKeyboard } from 'grammy';
import type { BotStore } from './dedupe.js';
import type { InternalApi } from './internal-api.js';
import { isNotModified } from './join.js';

const t = botMessages.absence;
/** «Boshqa» bosilgach matn shuncha kutiladi; keyin yozilgani — oddiy xabar (yozishma). */
const AWAIT_TTL_S = 2 * 60 * 60;
/** Bitta xabarda koʻrsatiladigan kunlar. */
const DAYS_SHOWN = 8;

const START_CB = 'abs';
const UUID = '[0-9a-f-]{36}';
const awaitKey = (tg: number): string => `absence:await:${tg}`;

type Student = BotAbsenceOptionsResult['students'][number];

/** Matn nimaning sababi: «Nega kelmadi?» soʻrovi yoki oldindan aytilayotgan kun. */
type Pending =
  | { type: 'ask'; askId: string; messageId: number }
  | { type: 'day'; studentId: string; date: string };

/** Kutilayotgan matn shu savolniki boʻlsa — bekor (boshqa farzandniki qoladi). */
async function dropPending(
  store: BotStore,
  tg: number,
  same: (p: Pending) => boolean,
): Promise<void> {
  const raw = await store.get(awaitKey(tg));
  if (raw && same(JSON.parse(raw) as Pending)) await store.del(awaitKey(tg));
}

export const absenceButton = (kb: InlineKeyboard): InlineKeyboard =>
  kb.row().text(t.button, START_CB);

const kindOf = (letter: string | undefined): AbsenceReasonKind =>
  ABSENCE_REASON_KINDS.find((k) => k[0] === letter) ?? 'other';

const compact = (date: string): string => date.replaceAll('-', '');
const expand = (d: string): string => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
const dayName = (date: string): string =>
  formatDate(new Date(`${date}T12:00:00+05:00`), { withYear: false });

/** Bosilgan xabar shu joyida oʻzgaradi; eskirgan (Telegram tahrirga bermaydi) — yangi xabar. */
async function replace(ctx: Context, text: string, keyboard?: InlineKeyboard): Promise<void> {
  const markup = keyboard ? { reply_markup: keyboard } : {};
  if (!ctx.callbackQuery?.message) {
    await ctx.reply(text, markup);
    return;
  }
  await ctx.editMessageText(text, markup).catch(async (err: unknown) => {
    if (!isNotModified(err)) await ctx.reply(text, markup);
  });
}

/** Javob natijasi asl xabar ostiga yoziladi, tugmalar olinadi (matn va qalin sarlavha qoladi). */
async function settleAsk(ctx: Context, line: string): Promise<void> {
  const msg = ctx.callbackQuery?.message;
  if (!msg || !('text' in msg) || !msg.text) {
    await ctx.reply(line);
    return;
  }
  await ctx
    .editMessageText(`${msg.text}\n\n${line}`, { entities: msg.entities })
    .catch(async (err: unknown) => {
      if (!isNotModified(err)) await ctx.reply(line);
    });
}

const askLine = (status: 'saved' | 'closed' | 'gone', reason: string): string =>
  status === 'saved' ? `✅ ${reason}. ${t.thanks}` : t[status];

/** BR-31a: «Nega kelmadi?» ostidagi tugma. */
async function onReason(ctx: Context, api: InternalApi, store: BotStore): Promise<void> {
  const [, askId = '', letter] = ctx.callbackQuery?.data?.split(':') ?? [];
  if (!ctx.from) return;
  await ctx.answerCallbackQuery().catch(() => undefined);
  const kind = kindOf(letter);
  if (kind === 'other') {
    const pending: Pending = {
      type: 'ask',
      askId,
      messageId: ctx.callbackQuery?.message?.message_id ?? 0,
    };
    await store.set(awaitKey(ctx.from.id), JSON.stringify(pending), 'EX', AWAIT_TTL_S);
    await ctx.reply(t.askText);
    return;
  }
  await dropPending(store, ctx.from.id, (p) => p.type === 'ask' && p.askId === askId);
  const r = await api.answerAbsence({ telegramId: ctx.from.id, askId, kind });
  await settleAsk(ctx, askLine(r.status, absenceMessages.kinds[kind]));
}

/** «Darsga kelolmayman» (tugma yoki buyruq): bitta oʻquvchi — darhol kunlar. */
async function onStart(ctx: Context, api: InternalApi): Promise<void> {
  if (!ctx.from) return;
  if (ctx.callbackQuery) await ctx.answerCallbackQuery().catch(() => undefined);
  const { students } = await api.absenceOptions(ctx.from.id);
  const [first, ...rest] = students;
  if (!first) {
    await ctx.reply(t.notForStaff);
    return;
  }
  if (rest.length === 0) {
    const { text, keyboard } = daysView(first);
    await ctx.reply(text, { reply_markup: keyboard });
    return;
  }
  const kb = new InlineKeyboard();
  for (const s of students) kb.text(s.fullName, `abp:${s.id}`).row();
  await ctx.reply(t.forWhom, { reply_markup: kb });
}

function daysView(s: Student): { text: string; keyboard: InlineKeyboard } {
  const keyboard = new InlineKeyboard();
  if (s.days.length === 0) return { text: t.noDays, keyboard };
  for (const d of s.days.slice(0, DAYS_SHOWN)) {
    const times = d.lessons.map((l) => l.startTime).join(', ');
    const told = d.reason ? ' ✅' : '';
    keyboard.text(`${dayName(d.date)}, ${times}${told}`, `abd:${s.id}:${compact(d.date)}`).row();
  }
  const text = s.self ? t.whichDaySelf : t.whichDay.replace('{name}', () => s.fullName);
  return { text, keyboard };
}

async function studentOf(ctx: Context, api: InternalApi, id: string): Promise<Student | null> {
  if (!ctx.from) return null;
  const { students } = await api.absenceOptions(ctx.from.id);
  return students.find((s) => s.id === id) ?? null;
}

async function onPick(ctx: Context, api: InternalApi): Promise<void> {
  const [, studentId = ''] = ctx.callbackQuery?.data?.split(':') ?? [];
  await ctx.answerCallbackQuery().catch(() => undefined);
  const s = await studentOf(ctx, api, studentId);
  if (!s) return replace(ctx, t.gone);
  const { text, keyboard } = daysView(s);
  await replace(ctx, text, keyboard);
}

async function onDay(ctx: Context, api: InternalApi): Promise<void> {
  const [, studentId = '', day = ''] = ctx.callbackQuery?.data?.split(':') ?? [];
  await ctx.answerCallbackQuery().catch(() => undefined);
  const s = await studentOf(ctx, api, studentId);
  if (!s) return replace(ctx, t.gone);
  const kb = new InlineKeyboard();
  for (const k of ABSENCE_REASON_KINDS)
    kb.text(absenceMessages.kinds[k], `abk:${studentId}:${day}:${k[0]}`);
  kb.row().text(t.otherDay, `abp:${studentId}`);
  const text = (s.self ? t.whySelf : t.why)
    .replace('{day}', dayName(expand(day)))
    .replace('{name}', () => s.fullName);
  await replace(ctx, text, kb);
}

interface DayReason {
  studentId: string;
  date: string;
  kind: AbsenceReasonKind;
  text?: string;
}

async function sendDay(ctx: Context, api: InternalApi, input: DayReason): Promise<string> {
  if (!ctx.from) return t.gone;
  const r = await api.sendAbsence({ telegramId: ctx.from.id, ...input });
  if (r.status !== 'saved') return t[r.status];
  const s = await studentOf(ctx, api, input.studentId);
  return (!s || s.self ? t.savedSelf : t.saved)
    .replace('{day}', dayName(input.date))
    .replace('{name}', () => s?.fullName ?? '')
    .replace('{reason}', () => absenceReasonText(input.kind, input.text));
}

async function onDayReason(ctx: Context, api: InternalApi, store: BotStore): Promise<void> {
  const [, studentId = '', day = '', letter] = ctx.callbackQuery?.data?.split(':') ?? [];
  if (!ctx.from) return;
  await ctx.answerCallbackQuery().catch(() => undefined);
  const kind = kindOf(letter);
  const date = expand(day);
  if (kind === 'other') {
    const pending: Pending = { type: 'day', studentId, date };
    await store.set(awaitKey(ctx.from.id), JSON.stringify(pending), 'EX', AWAIT_TTL_S);
    await replace(ctx, t.askText);
    return;
  }
  await dropPending(
    store,
    ctx.from.id,
    (p) => p.type === 'day' && p.studentId === studentId && p.date === date,
  );
  await replace(ctx, await sendDay(ctx, api, { studentId, date, kind }));
}

/** «Boshqa»dan keyingi matn — sabab. */
async function onText(ctx: Context, api: InternalApi, p: Pending, raw: string): Promise<void> {
  if (!ctx.from) return;
  const text = raw.trim().slice(0, ABSENCE_REASON_TEXT_MAX);
  if (p.type === 'day') {
    const { studentId, date } = p;
    await ctx.reply(await sendDay(ctx, api, { studentId, date, kind: 'other', text }));
    return;
  }
  const r = await api.answerAbsence({
    telegramId: ctx.from.id,
    askId: p.askId,
    kind: 'other',
    text,
  });
  await ctx.reply(r.status === 'saved' ? `✅ ${t.thanks}` : t[r.status]);
  // Asl xabardagi tugmalar olinadi (eskirgan boʻlsa Telegram rad etadi — javob baribir saqlangan).
  if (p.messageId && ctx.chat)
    await ctx.api.editMessageReplyMarkup(ctx.chat.id, p.messageId).catch(() => undefined);
}

/**
 * Kelmaslik sababi: soʻrovga javob (BR-31a) va oldindan aytish (FR-ATT-7). Kim kimning nomidan
 * javob bera olishini API tekshiradi — bot faqat uzatadi.
 */
export function registerAbsence(bot: Bot, api: InternalApi, store: BotStore): void {
  bot.on('message:text', async (ctx, next) => {
    const key = awaitKey(ctx.from.id);
    const pending = await store.get(key);
    if (!pending) return next();
    // Buyruq — fikridan qaytdi; boʻsh joydan iborat matn boʻlmaydi (Telegram kesadi).
    if (ctx.message.text.startsWith('/')) {
      await store.del(key);
      return next();
    }
    await onText(ctx, api, JSON.parse(pending) as Pending, ctx.message.text);
    // Faqat yetkazilgach: API xato bersa qayta yozilgan matn ham sabab boʻladi.
    await store.del(key);
  });
  bot.command('kelolmayman', (ctx) => onStart(ctx, api));
  bot.callbackQuery(START_CB, (ctx) => onStart(ctx, api));
  bot.callbackQuery(new RegExp(`^abr:${UUID}:[sfo]$`), (ctx) => onReason(ctx, api, store));
  bot.callbackQuery(new RegExp(`^abp:${UUID}$`), (ctx) => onPick(ctx, api));
  bot.callbackQuery(new RegExp(`^abd:${UUID}:\\d{8}$`), (ctx) => onDay(ctx, api));
  bot.callbackQuery(new RegExp(`^abk:${UUID}:\\d{8}:[sfo]$`), (ctx) =>
    onDayReason(ctx, api, store),
  );
}
