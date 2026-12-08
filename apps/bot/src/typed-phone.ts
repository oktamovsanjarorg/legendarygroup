import { normalizePhone } from '@lg/contracts';
import { botMessages as t } from '@lg/i18n';
import type { Bot, Context, InlineKeyboard } from 'grammy';
import type { BotStore } from './dedupe.js';
import { acceptPendingInvite, guardianInviteKey } from './guardian-invite.js';
import { askWhoAreYou, escapeHtml, TYPE_PHONE_CB } from './keyboards.js';
import type { InternalApi } from './internal-api.js';
import { studentCodeKey, STUDENT_CODE_TTL_S, takeStudentIntent } from './student-login.js';

const TTL_S = 10 * 60;
const awaitKey = (tgId: number): string => `typed:await:${tgId}`;
/** Joriy raqam qoʻlda yozilgan — bazadagi ota-onaga avtomatik ulanmaydi (Q-130). */
const typedKey = (tgId: number): string => `typed:phone:${tgId}`;

export const isTypedPhone = async (store: BotStore, tgId: number): Promise<boolean> =>
  (await store.get(typedKey(tgId))) !== null;

export async function clearTypedPhone(store: BotStore, tgId: number): Promise<void> {
  await store.del(typedKey(tgId));
  await store.del(awaitKey(tgId));
}

/** Havolasiz yozilgan raqam: faqat admin soʻrovi (T-223). */
export async function requestTypedGuardian(
  ctx: Context,
  api: InternalApi,
  phone: string,
): Promise<void> {
  if (!ctx.from) return;
  const fullName =
    [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(' ') || 'Foydalanuvchi';
  const res = await api.requestGuardianByTypedPhone({
    telegramId: ctx.from.id,
    phone,
    fullName,
    username: ctx.from.username,
  });
  const text =
    res.result === 'pending_approval'
      ? `<b>${t.parentOnboarding.pendingTitle}</b>\n${t.parentOnboarding.pendingBody}`
      : t.typedPhone.requestCreated.replace('{phone}', escapeHtml(phone));
  await ctx.reply(text, { parse_mode: 'HTML' });
}

interface Typed {
  ctx: Context;
  api: InternalApi;
  store: BotStore;
  phone: string;
  openApp: () => InlineKeyboard;
}

/** Yozilgan raqam keldi: havola → ota-ona; «Men oʻquvchiman» → kod; aks holda — kimsiz? */
async function onTypedPhone({ ctx, api, store, phone, openApp }: Typed): Promise<void> {
  if (!ctx.from) return;
  const id = ctx.from.id;
  if (await store.get(guardianInviteKey(id))) {
    await acceptPendingInvite({ ctx, api, store, phone, openApp, verified: false });
    return;
  }
  // Kod bosqichi uchun raqam (T-126): kod — isbot, raqam unga mos boʻlishi kerak
  await store.set(studentCodeKey(id), phone, 'EX', STUDENT_CODE_TTL_S);
  await store.set(typedKey(id), '1', 'EX', TTL_S);
  if (await takeStudentIntent(store, id)) {
    await ctx.reply(t.studentLogin.promptCode, { reply_markup: { remove_keyboard: true } });
    return;
  }
  await askWhoAreYou(ctx, phone, false);
}

/**
 * T-223 (Q-130): «✍️ Raqamni qoʻlda yozish». SMS yoʻq — yozilgan raqam tasdiqlanmaydi, shuning
 * uchun u faqat havola (isbot) yoki kod (isbot) bilan ulaydi; boshqa holatda — admin soʻrovi.
 */
export function registerTypedPhone(
  bot: Bot,
  api: InternalApi,
  store: BotStore,
  openApp: () => InlineKeyboard,
): void {
  // Raqam bazada topilmagach chiqadigan «✍️ Boshqa raqamni yozish»
  bot.callbackQuery(TYPE_PHONE_CB, async (ctx) => {
    await ctx.answerCallbackQuery();
    await store.set(awaitKey(ctx.from.id), '1', 'EX', TTL_S);
    await ctx.reply(t.typedPhone.prompt, { reply_markup: { remove_keyboard: true } });
  });

  bot.on('message:text', async (ctx, next) => {
    const key = awaitKey(ctx.from.id);
    if (!(await store.get(key))) return next();
    const phone = normalizePhone(ctx.message.text);
    if (!phone) {
      await ctx.reply(t.typedPhone.invalid);
      return;
    }
    await store.del(key);
    await onTypedPhone({ ctx, api, store, phone, openApp });
  });
}
