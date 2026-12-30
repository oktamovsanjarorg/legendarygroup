import { botMessages as t } from '@lg/i18n';
import { Bot, type Context, InlineKeyboard } from 'grammy';
import type { UserFromGetMe } from 'grammy/types';
import { type DedupeStore, dedupeUpdates } from './dedupe.js';
import type { BotEnv } from './env.js';
import type { InternalApi } from './internal-api.js';
import { registerStaffLogin } from './staff-login.js';
import { registerAbsence } from './absence.js';
import { registerJoin } from './join.js';
import { registerTypedPhone } from './typed-phone.js';
import { registerStaffOnboarding } from './staff-onboarding.js';
import { registerInbox } from './inbox.js';
import { registerExcelAnswers, registerExcelFile } from './test-excel.js';

export interface BotDeps {
  env: Pick<BotEnv, 'TELEGRAM_BOT_TOKEN' | 'TELEGRAM_MINIAPP_URL'>;
  store: DedupeStore;
  /** API ichki chaqiruvlari (taklif, kontakt). */
  api: InternalApi;
  log: { error: (obj: unknown, msg: string) => void };
  /** Testlarda: `getMe` so'rovisiz. */
  botInfo?: UserFromGetMe;
}

/** Telegram `web_app` tugmasi faqat HTTPS bilan ishlaydi; lokal http'da — oddiy havola. */
export const isHttps = (url: string): boolean => url.startsWith('https://');

const openAppKeyboard = (url: string): InlineKeyboard =>
  isHttps(url)
    ? new InlineKeyboard().webApp(t.openApp, url)
    : new InlineKeyboard().url(t.openApp, url);

/**
 * Bot — yupqa qatlam (03 §2): biznes mantiq yo'q, DB yo'q. Javob faqat update kontekstida
 * (`ctx.reply`); boshqa barcha xabarlar — worker navbati (`telegram-outbox`) orqali.
 * Xodim ulanishi — T-101; ota-ona ro'yxatdan o'tishi — T-110, chek yuborish — T-206.
 */
export function createBot(deps: BotDeps): Bot {
  const bot = new Bot(deps.env.TELEGRAM_BOT_TOKEN, deps.botInfo ? { botInfo: deps.botInfo } : {});
  const url = deps.env.TELEGRAM_MINIAPP_URL;

  bot.use(dedupeUpdates(deps.store));
  // Webhook'da `bot.catch` ishlamaydi: xato 500 bo'lib, Telegram takrorini dedupe jim tashlardi (T-544).
  bot.use(async (ctx, next) => {
    try {
      await next();
    } catch (err) {
      deps.log.error({ err, updateId: ctx.update.update_id }, 'Bot update xatosi');
      await ctx.reply(t.error).catch(() => undefined);
    }
  });
  // T-523: /start yoki botni blokdan chiqarish — «botni bloklagan» belgisi olinadi (javobni kutmaydi).
  bot.use(async (ctx, next) => {
    const chat = ctx.myChatMember;
    const back = chat
      ? chat.new_chat_member.status === 'member'
      : ctx.message?.text?.startsWith('/start');
    if (back && ctx.chat?.type === 'private' && ctx.from)
      void deps.api
        .markReachable?.(ctx.from.id)
        .catch((err: unknown) => deps.log.error({ err }, 'markReachable xatosi'));
    await next();
  });
  // BR-31a, FR-ATT-7: kelmaslik sababi — «Boshqa»dan keyingi matn boshqa ishlovchilarga tushmasin
  registerAbsence(bot, deps.api, deps.store);
  // T-586: Excel fayl tugmalari va soʻralgan sana/kalit — boshqa matn ishlovchilaridan oldin
  registerExcelAnswers(bot, deps.api, deps.store);
  // T-229: havolasiz — oʻquvchi (ism → raqam → ustoz kartasi); kartadagi tugmalar
  registerJoin(bot, deps.api, deps.store, () => openAppKeyboard(url));
  // T-223: raqamni qoʻlda yozish — boshqa matn ishlovchilaridan oldin
  registerTypedPhone(bot, deps.api, deps.store, () => openAppKeyboard(url));
  // Onboarding: `/start` va kontakt ulashish — xodim (Q-98), ota-ona (T-110)
  registerStaffOnboarding(bot, deps.api, () => openAppKeyboard(url), deps.store);
  // Web "Telegram orqali kirish" tasdig'i (ADR 0006 §6)
  registerStaffLogin(bot, deps.api);
  bot.command('help', (ctx: Context) =>
    ctx.reply(`<b>${t.help.title}</b>\n${t.help.body}`, { parse_mode: 'HTML' }),
  );
  // ADR 0012: ota-ona/oʻquvchi xabari — yozishmaga; xodimning kartaga Reply'i — javob.
  registerInbox(bot, deps.api);
  // T-586: xodim Excel tashladi — test natijasi (yozishmaga tushgani va Reply bu yerga yetib kelmaydi)
  registerExcelFile(bot, deps.api, deps.store);
  // To'lov cheki (rasm yoki fayl) kelganda — ilovaga yo'naltirish (T-206)
  bot.on(['message:photo', 'message:document'], (ctx: Context) =>
    ctx.reply(`<b>${t.receiptUploadHelp.title}</b>\n\n${t.receiptUploadHelp.body}`, {
      parse_mode: 'HTML',
      reply_markup: openAppKeyboard(url),
    }),
  );
  // Erkin matnli xabarlar uchun yo'naltiruvchi javob
  bot.on('message:text', (ctx: Context) =>
    ctx.reply(`<b>${t.unknownMessage.title}</b>\n\n${t.unknownMessage.body}`, {
      parse_mode: 'HTML',
      reply_markup: openAppKeyboard(url),
    }),
  );

  // Long polling: dedupe (Redis) xatosi bot'ni to'xtatmaydi; qolgan xatolar yuqorida ushlanadi.
  bot.catch((err) => {
    deps.log.error({ err: err.error, updateId: err.ctx.update.update_id }, 'Bot update xatosi');
  });
  return bot;
}

/** Chap pastdagi menyu tugmasi → Mini App (faqat HTTPS — Telegram talabi). */
export async function configureMenuButton(bot: Bot, url: string): Promise<boolean> {
  if (!isHttps(url)) return false;
  await bot.api.setChatMenuButton({
    menu_button: { type: 'web_app', text: t.menuButton, web_app: { url } },
  });
  return true;
}
