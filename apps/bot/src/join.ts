import { JoinFullName } from '@lg/contracts';
import { botMessages as t } from '@lg/i18n';
import { type Bot, type Context, InlineKeyboard } from 'grammy';
import type { BotStore } from './dedupe.js';
import { escapeHtml, shareKeyboard, TYPE_PHONE_CB } from './keyboards.js';
import type { InternalApi } from './internal-api.js';

const DAY_S = 24 * 60 * 60;
/** Yozilgan ism-familiya (raqam kelguncha). */
const nameKey = (tg: number): string => `join:name:${tg}`;
/** Ism kutilmoqda; qiymat — oldin kelgan raqam (`{"phone","verified"}`) yoki boʻsh. */
const awaitKey = (tg: number): string => `join:await:${tg}`;

export const INVITE_CB = 'inv:me';
export const inviteButton = (kb: InlineKeyboard): InlineKeyboard =>
  kb.row().text(t.join.inviteButton, INVITE_CB);

interface PendingPhone {
  phone: string;
  verified: boolean;
}

/** /start (roʻyxatda yoʻq) yoki raqam ismdan oldin keldi — ism-familiya soʻraladi. */
export async function askName(ctx: Context, store: BotStore, pending?: PendingPhone) {
  if (!ctx.from) return;
  await store.set(awaitKey(ctx.from.id), pending ? JSON.stringify(pending) : '', 'EX', DAY_S);
  await ctx.reply(t.join.askName, { parse_mode: 'HTML', reply_markup: { remove_keyboard: true } });
}

interface Submit {
  ctx: Context;
  api: InternalApi;
  store: BotStore;
  phone: string;
  verified: boolean;
  openApp: () => InlineKeyboard;
}

/** Raqam bazada ota-ona/xodimniki emas — oʻquvchi soʻrovi (T-229). Ism yoʻq — avval ism. */
export async function submitJoin(s: Submit): Promise<void> {
  const { ctx, api, store } = s;
  if (!ctx.from) return;
  const fullName = await store.get(nameKey(ctx.from.id));
  if (!fullName) return askName(ctx, store, { phone: s.phone, verified: s.verified });
  const res = await api.join({
    telegramId: ctx.from.id,
    username: ctx.from.username,
    fullName,
    phone: s.phone,
    phoneVerified: s.verified,
  });
  const hide = { remove_keyboard: true } as const;
  if (res.result === 'linked' || res.result === 'already_linked') {
    const name = escapeHtml(res.fullName ?? fullName);
    await ctx.reply(t.join.linked.replace('{name}', name), {
      parse_mode: 'HTML',
      reply_markup: hide,
    });
    await ctx.reply(t.openApp, { reply_markup: inviteButton(s.openApp()) });
    return;
  }
  if (res.result === 'guardian_linked') {
    const list = (res.children ?? []).map((n) => `• ${escapeHtml(n)}`).join('\n');
    await ctx.reply(t.join.guardianLinked.replace('{children}', list), {
      parse_mode: 'HTML',
      reply_markup: hide,
    });
    await ctx.reply(t.openApp, { reply_markup: s.openApp() });
    return;
  }
  if (res.result === 'in_use') {
    await ctx.reply(t.studentLogin.inUse, { reply_markup: hide });
    return;
  }
  await ctx.reply(s.verified ? t.join.pending : t.join.pendingTyped, {
    reply_markup: s.verified
      ? new InlineKeyboard().text(t.parentOnboarding.typeButton, TYPE_PHONE_CB)
      : hide,
  });
}

async function onName(
  ctx: Context,
  api: InternalApi,
  store: BotStore,
  openApp: () => InlineKeyboard,
) {
  if (!ctx.from || !ctx.message?.text) return;
  const parsed = JoinFullName.safeParse(ctx.message.text);
  if (!parsed.success) {
    await ctx.reply(t.join.badName);
    return;
  }
  const id = ctx.from.id;
  const pending = await store.get(awaitKey(id));
  await store.del(awaitKey(id));
  await store.set(nameKey(id), parsed.data, 'EX', DAY_S);
  if (pending) {
    const p = JSON.parse(pending) as PendingPhone;
    await submitJoin({ ctx, api, store, phone: p.phone, verified: p.verified, openApp });
    return;
  }
  await ctx.reply(t.join.askPhone.replace('{name}', escapeHtml(parsed.data)), {
    parse_mode: 'HTML',
    reply_markup: shareKeyboard(),
  });
}

/** Telegram «message is not modified» — xato emas (B-02): xabar allaqachon shu holatda. */
export const isNotModified = (err: unknown): boolean =>
  err instanceof Error && err.message.includes('message is not modified');

/**
 * Ustoz kartasi: callback'ga DARHOL javob (⏳ aylanib qolmasin) → qaror → hal boʻlsa karta
 * tahrirlanadi: tugmalar olib tashlanadi, ostiga natija (kim, qachon); «Ilovani ochish» qoladi.
 * Rad etilsa (ruxsat yoʻq va h.k.) — sababi alohida xabarda.
 */
async function onDecide(ctx: Context, api: InternalApi, openApp: () => InlineKeyboard) {
  if (!ctx.from || !ctx.callbackQuery?.data) return;
  await ctx.answerCallbackQuery({ text: t.join.working }).catch(() => undefined);
  const r = await api.decideJoin(ctx.from.id, ctx.callbackQuery.data);
  const msg = ctx.callbackQuery.message;
  if (!r.result || !msg || !('text' in msg) || !msg.text) {
    await ctx.reply(r.result ?? r.toast);
    return;
  }
  await ctx
    .editMessageText(`${msg.text}\n\n${r.result}`, {
      entities: msg.entities,
      reply_markup: openApp(),
    })
    .catch(async (err: unknown) => {
      if (!isNotModified(err)) await ctx.reply(r.result ?? '');
    });
}

/** Oʻquvchi: «Ota-onangizni ulang» → T-222 havolasi + Telegram ulashish oynasi. */
async function onInvite(ctx: Context, api: InternalApi) {
  if (!ctx.from) return;
  await ctx.answerCallbackQuery();
  const r = await api.selfInvite(ctx.from.id);
  if (r.result !== 'ok' || !r.url) {
    await ctx.reply(t.join.notStudent);
    return;
  }
  const share = `https://t.me/share/url?url=${encodeURIComponent(r.url)}&text=${encodeURIComponent(t.join.shareText)}`;
  await ctx.reply(t.join.inviteText.replace('{url}', r.url), {
    reply_markup: new InlineKeyboard().url(t.join.inviteShare, share),
  });
}

/**
 * T-229 (Q-131): havolasiz kelgan — oʻquvchi. Ism-familiya → raqam → (mos kelsa) darhol ulanadi,
 * aks holda ustoz/admin kartasi. Ota-ona — faqat havola orqali (T-222).
 */
export function registerJoin(
  bot: Bot,
  api: InternalApi,
  store: BotStore,
  openApp: () => InlineKeyboard,
): void {
  bot.on('message:text', async (ctx, next) => {
    // Buyruq yoki 6 xonali kod (T-126 zaxira yoʻli) — ism emas
    if (ctx.message.text.startsWith('/') || /^\d{6}$/.test(ctx.message.text.trim())) return next();
    if ((await store.get(awaitKey(ctx.from.id))) === null) return next();
    await onName(ctx, api, store, openApp);
  });
  bot.callbackQuery(/^j[rf]:/, (ctx) => onDecide(ctx, api, openApp));
  bot.callbackQuery(INVITE_CB, (ctx) => onInvite(ctx, api));
}
