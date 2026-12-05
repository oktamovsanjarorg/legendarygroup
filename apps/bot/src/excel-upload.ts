import type { BotExcelResult } from '@lg/contracts';
import { botMessages as t } from '@lg/i18n';
import { type Bot, type Context, InlineKeyboard } from 'grammy';
import type { BotStore } from './dedupe.js';
import type { InternalApi } from './internal-api.js';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** Tanlash tugmasi bosilguncha fayl ID'si (1 soat) — callback_data 64 baytga sig'maydi. */
const FILE_TTL_S = 60 * 60;
const fileKey = (tgId: number) => `xl:file:${tgId}`;
const CALLBACK = /^xlt:([0-9a-f-]{36})$/;

export const isExcel = (doc: { mime_type?: string; file_name?: string }): boolean =>
  doc.mime_type === XLSX || /\.xlsx$/i.test(doc.file_name ?? '');

/** MT-08 deep link (screens.md §5: `imp_<importId>`). */
const reviewKeyboard = (botUsername: string, importId: string) =>
  new InlineKeyboard().url(
    t.excelImport.review,
    `https://t.me/${botUsername}/app?startapp=imp_${importId}`,
  );

interface AnswerDeps {
  openApp: () => InlineKeyboard;
  store: BotStore;
  fileId: string;
}

async function answer(ctx: Context, res: BotExcelResult, { openApp, store, fileId }: AnswerDeps) {
  if (res.status === 'no_tests') {
    await ctx.reply(t.excelImport.noTests, { reply_markup: openApp() });
  } else if (res.status === 'choose' && ctx.from) {
    await store.set(fileKey(ctx.from.id), fileId, 'EX', FILE_TTL_S);
    const kb = new InlineKeyboard();
    for (const x of res.tests) kb.text(`${x.title} · ${x.groupName}`, `xlt:${x.id}`).row();
    await ctx.reply(t.excelImport.choose, { reply_markup: kb });
  } else if (res.status === 'ready') {
    await ctx.reply(t.excelImport.ready.replace('{title}', res.testTitle), {
      reply_markup: reviewKeyboard(ctx.me.username, res.importId),
    });
  }
}

/**
 * B-04 (T-302): ustoz `.xlsx` yuboradi → API qaysi testlarga mumkinligini aytadi → bitta bo'lsa
 * darhol, bir nechta bo'lsa tanlagach → «Ko'rib chiqish» (MT-08). Ustoz bo'lmagan yuboruvchi —
 * keyingi handler (to'lov cheki yo'riqnomasi).
 */
export function registerExcelUpload(
  bot: Bot,
  api: InternalApi,
  store: BotStore,
  openApp: () => InlineKeyboard,
) {
  bot.on('message:document', async (ctx, next) => {
    const doc = ctx.message.document;
    if (!isExcel(doc)) return next();
    const res = await api.excelImport({ telegramId: ctx.from.id, telegramFileId: doc.file_id });
    if (res.status === 'not_teacher') return next();
    await answer(ctx, res, { openApp, store, fileId: doc.file_id });
  });

  bot.callbackQuery(CALLBACK, async (ctx) => {
    const testId = CALLBACK.exec(ctx.callbackQuery.data)?.[1] ?? '';
    const fileId = await store.get(fileKey(ctx.from.id));
    await ctx.answerCallbackQuery();
    if (!fileId) return void (await ctx.reply(t.excelImport.expired));
    const res = await api.excelImport({ telegramId: ctx.from.id, telegramFileId: fileId, testId });
    if (res.status === 'ready') await store.del(fileKey(ctx.from.id));
    await answer(ctx, res, { openApp, store, fileId });
  });
}
