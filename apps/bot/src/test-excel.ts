import {
  BOT_EXCEL_ASKS,
  type BotExcelActionRequest,
  type BotExcelButton,
  type BotExcelReply,
} from '@lg/contracts';
import { type Bot, type Context, InlineKeyboard } from 'grammy';
import type { BotStore } from './dedupe.js';
import type { InternalApi } from './internal-api.js';
import { isNotModified } from './join.js';

/** Soʻralgan sana yoki kalit shuncha kutiladi; keyin yozilgani — oddiy xabar. */
const AWAIT_TTL_S = 60 * 60;
const awaitKey = (tg: number): string => `test-excel:await:${tg}`;
type Pending = NonNullable<BotExcelReply['ask']>;

const DATA = /^xl:(show|group|keytest|ask|save|cancel|files):([0-9a-f-]{36})(?::(\w{1,12}))?$/;
/** Yangi xabar bilan javob: asl xabar (natija yoki tugmalar) oʻrnida qoladi. */
const KEEPS_MESSAGE = new Set(['ask', 'files']);

const EXCEL_NAME = /\.(xlsx|xls|xlsm|xlsb|csv)$/i;
const EXCEL_MIME = /spreadsheetml|ms-excel|text\/csv/;

function keyboard(rows: readonly (readonly BotExcelButton[])[]): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const row of rows) {
    for (const b of row) {
      if (b.data) kb.text(b.text, b.data);
      else if (b.url?.startsWith('https://')) kb.webApp(b.text, b.url);
      else if (b.url) kb.url(b.text, b.url);
    }
    kb.row();
  }
  return kb;
}

const options = (r: BotExcelReply, last: boolean) => ({
  parse_mode: 'HTML' as const,
  link_preview_options: { is_disabled: true },
  ...(last && r.buttons.length > 0 ? { reply_markup: keyboard(r.buttons) } : {}),
});

/** Matnlar tartib bilan; `edit` — bosilgan xabarning oʻrniga (eskirgan boʻlsa — yangi xabar). */
async function deliver(ctx: Context, r: BotExcelReply, edit: boolean): Promise<void> {
  for (const [i, text] of r.texts.entries()) {
    const o = options(r, i === r.texts.length - 1);
    if (i > 0 || !edit) {
      await ctx.reply(text, o);
      continue;
    }
    await ctx.editMessageText(text, o).catch(async (err: unknown) => {
      if (!isNotModified(err)) await ctx.reply(text, o);
    });
  }
}

/** Javob soʻralgan boʻlsa — keyingi matn shuniki; aks holda kutish tugaydi. */
async function remember(store: BotStore, tg: number, r: BotExcelReply): Promise<void> {
  if (r.ask) await store.set(awaitKey(tg), JSON.stringify(r.ask), 'EX', AWAIT_TTL_S);
  else await store.del(awaitKey(tg));
}

function parsePending(raw: string | null): Pending | null {
  if (!raw) return null;
  const p = JSON.parse(raw) as Pending;
  return BOT_EXCEL_ASKS.includes(p.field) ? p : null;
}

/** Tugmalar va soʻralgan matn. Kim ekani, ruxsati va javob matni — API'da (03 §2). */
export function registerExcelAnswers(bot: Bot, api: InternalApi, store: BotStore): void {
  bot.callbackQuery(DATA, async (ctx) => {
    const [, action = 'show', importId = '', arg] = DATA.exec(ctx.callbackQuery.data) ?? [];
    await ctx.answerCallbackQuery().catch(() => undefined);
    const r = await api.excelAction({
      telegramId: ctx.from.id,
      importId,
      action: action as BotExcelActionRequest['action'],
      ...(arg ? { arg } : {}),
    });
    await remember(store, ctx.from.id, r);
    await deliver(ctx, r, !KEEPS_MESSAGE.has(action));
  });

  bot.on('message:text', async (ctx, next) => {
    const pending = parsePending(await store.get(awaitKey(ctx.from.id)));
    if (!pending || ctx.chat.type !== 'private' || ctx.message.reply_to_message) return next();
    if (ctx.message.text.startsWith('/')) {
      await store.del(awaitKey(ctx.from.id));
      return next();
    }
    const r = await api.excelAction({
      telegramId: ctx.from.id,
      importId: pending.importId,
      action: 'text',
      arg: pending.field,
      text: ctx.message.text,
    });
    await remember(store, ctx.from.id, r);
    await deliver(ctx, r, false);
  });
}

/** Xodim tashlagan Excel fayl; `skip` yoki Excel emas — keyingi (odatdagi) ishlovchi. */
export function registerExcelFile(bot: Bot, api: InternalApi, store: BotStore): void {
  bot.on('message:document', async (ctx, next) => {
    const { document: d, reply_to_message: replied } = ctx.message;
    const name = d.file_name ?? '';
    const excel = EXCEL_NAME.test(name) || EXCEL_MIME.test(d.mime_type ?? '');
    if (!excel || replied || ctx.chat.type !== 'private') return next();
    await ctx.replyWithChatAction('typing').catch(() => undefined);
    const r = await api.excelFile({
      telegramId: ctx.from.id,
      fileId: d.file_id,
      fileName: name || 'natija.xlsx',
      fileSize: d.file_size ?? null,
    });
    if (r.status === 'skip') return next();
    await remember(store, ctx.from.id, r);
    await deliver(ctx, r, false);
  });
}
