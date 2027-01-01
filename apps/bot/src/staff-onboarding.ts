import { botMessages as t } from '@lg/i18n';
import type { Bot, Context, InlineKeyboard } from 'grammy';
import type { BotStore } from './dedupe.js';
import { escapeHtml, shareKeyboard } from './keyboards.js';
import { absenceButton } from './absence.js';
import { askName, inviteButton, submitJoin } from './join.js';
import { clearTypedPhone, isTypedPhone, requestTypedGuardian } from './typed-phone.js';
import { acceptPendingInvite, inviteTokenOf, startGuardianInvite } from './guardian-invite.js';
import type { InternalApi } from './internal-api.js';
import { joinInviteTokenOf, startJoinInvite } from './join-invite.js';

/** Ulashilgan raqam 10 daqiqa turadi — «Ota-ona sifatida soʻrov yuborish» uchun. */
const CONTACT_TTL_S = 10 * 60;
const contactKey = (tgId: number): string => `contact:phone:${tgId}`;

async function handleLinkedStatus(
  ctx: Context,
  status: { role?: string; fullName?: string; students?: { fullName: string }[] },
  openApp: () => InlineKeyboard,
): Promise<void> {
  if (status.role === 'guardian') {
    const children =
      (status.students ?? []).map((s) => `• ${escapeHtml(s.fullName)}`).join('\n') ||
      t.parentOnboarding.childrenFallback;
    const text = t.parentOnboarding.alreadyLinked
      .replace('{name}', escapeHtml(status.fullName ?? ''))
      .replace('{children}', children);
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: absenceButton(openApp()) });
    return;
  }
  if (status.role === 'student') {
    const text = t.join.studentGreeting.replace('{name}', escapeHtml(status.fullName ?? ''));
    // T-229: oʻquvchi ota-onasini oʻzi taklif qiladi
    await ctx.reply(text, {
      parse_mode: 'HTML',
      reply_markup: inviteButton(absenceButton(openApp())),
    });
    return;
  }
  const text = t.parentOnboarding.staffGreeting.replace(
    '{name}',
    escapeHtml(status.fullName ?? ''),
  );
  await ctx.reply(text, { parse_mode: 'HTML', reply_markup: openApp() });
}

async function onNormalStart(
  ctx: Context,
  api: InternalApi,
  openApp: () => InlineKeyboard,
  store: BotStore,
): Promise<void> {
  if (!ctx.from) return;
  const status = await api.checkStatus(ctx.from.id);

  if (status.status === 'linked') {
    await handleLinkedStatus(ctx, status, openApp);
    return;
  }

  if (status.status === 'pending_approval') {
    await ctx.reply(
      `<b>${t.parentOnboarding.pendingTitle}</b>\n${t.parentOnboarding.pendingBody}`,
      // Raqam tugmasi qoladi: keyin xodim qilib qo'shilgan odam shu yerda tiqilib qolmasin (Q-98)
      { parse_mode: 'HTML', reply_markup: shareKeyboard() },
    );
    return;
  }

  if (status.status === 'rejected') {
    await ctx.reply(
      t.parentOnboarding.rejectedBody.replace('{reason}', () =>
        status.rejectReason
          ? t.parentOnboarding.rejectedReason.replace('{reason}', () => status.rejectReason ?? '')
          : '',
      ),
      { reply_markup: shareKeyboard() },
    );
    return;
  }

  // T-229 (Q-131): havolasiz kelgan — oʻquvchi: avval ism-familiya, keyin raqam
  await ctx.reply(`<b>${t.parentOnboarding.welcomeTitle}</b>`, { parse_mode: 'HTML' });
  await askName(ctx, store);
}

async function handleStaffContact(
  ctx: Context,
  api: InternalApi,
  contact: { phone_number: string },
  openApp: () => InlineKeyboard,
): Promise<boolean> {
  if (!ctx.from) return false;
  const staffRes = await api.shareContact({
    telegramId: ctx.from.id,
    phone: contact.phone_number,
    username: ctx.from.username,
  });

  if (staffRes.result === 'conflict') {
    await ctx.reply(t.staffInvite.conflict, { reply_markup: { remove_keyboard: true } });
    return true;
  }
  if (staffRes.result !== 'staff_linked' && staffRes.result !== 'already_linked') {
    return false;
  }

  await ctx.reply(
    `<b>${t.staffInvite.linked.replace('{name}', escapeHtml(staffRes.fullName ?? ''))}</b>`,
    { parse_mode: 'HTML', reply_markup: { remove_keyboard: true } },
  );
  await ctx.reply(t.staffInvite.linkedBody, { reply_markup: openApp() });
  return true;
}

type GuardianResult = Awaited<ReturnType<InternalApi['shareGuardianContact']>>;

async function replyGuardianLinked(
  ctx: Context,
  res: GuardianResult,
  openApp: () => InlineKeyboard,
): Promise<void> {
  const children =
    (res.students ?? []).map((s) => `• ${escapeHtml(s.fullName)}`).join('\n') ||
    t.parentOnboarding.childrenFallback;
  const name = escapeHtml(res.fullName ?? '');
  const linked = res.result === 'guardian_linked';
  const title = linked
    ? t.parentOnboarding.linkedTitle.replace('{name}', name)
    : t.parentOnboarding.alreadyLinked.replace('{name}', name).replace('{children}', children);
  const body = linked ? t.parentOnboarding.linkedChildren.replace('{children}', children) : '';
  await ctx.reply(`<b>${title}</b>${body ? `\n\n${body}` : ''}`, {
    parse_mode: 'HTML',
    reply_markup: { remove_keyboard: true },
  });
  await ctx.reply(t.openApp, { reply_markup: absenceButton(openApp()) });
}

interface GuardianContactInput {
  ctx: Context;
  api: InternalApi;
  phone: string;
  openApp: () => InlineKeyboard;
  /** `false` — topilmasa soʻrov yaratilmaydi: oʻquvchi soʻrovi (T-229). */
  createRequest: boolean;
  store: BotStore;
}

async function handleGuardianContact(input: GuardianContactInput): Promise<void> {
  const { ctx, api, phone, openApp, createRequest, store } = input;
  if (!ctx.from) return;
  const fullName =
    [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(' ') || 'Foydalanuvchi';
  const res = await api.shareGuardianContact({
    telegramId: ctx.from.id,
    phone,
    fullName,
    username: ctx.from.username,
    createRequest,
  });
  if (res.result === 'conflict') {
    await ctx.reply(t.staffInvite.conflict, { reply_markup: { remove_keyboard: true } });
    return;
  }
  if (res.result === 'own_phone') {
    await ctx.reply(t.guardianInvite.ownPhone, { reply_markup: { remove_keyboard: true } });
    return;
  }
  if (res.result === 'not_found') {
    // T-229 (Q-131): ota-ona/xodim emas — oʻquvchi (raqam mos kelsa darhol, aks holda ustozga)
    await submitJoin({ ctx, api, store, phone, verified: true, openApp });
    return;
  }
  if (res.result === 'guardian_linked' || res.result === 'already_linked') {
    await replyGuardianLinked(ctx, res, openApp);
    return;
  }
  await ctx.reply(
    `<b>${t.parentOnboarding.requestCreatedTitle}</b>\n\n${t.parentOnboarding.requestCreatedBody.replace('{phone}', escapeHtml(phone))}`,
    { parse_mode: 'HTML', reply_markup: { remove_keyboard: true } },
  );
}

/**
 * Onboarding (T-101 xodim, T-110 ota-ona): telefon raqamni ulashish — yagona kirish yo'li (Q-98).
 */
export function registerStaffOnboarding(
  bot: Bot,
  api: InternalApi,
  openApp: () => InlineKeyboard,
  store: BotStore,
): void {
  // Eski `/start inv_<token>` havolalari ham shu yerga tushadi — token endi kerak emas (Q-98)
  bot.command('start', async (ctx) => {
    // T-222: ota-ona taklif havolasi — `/start gi_<token>`
    const invite = inviteTokenOf(ctx.match);
    if (invite !== null) return startGuardianInvite(ctx, api, store, invite);
    // T-558: oʻquvchi yoki guruh havolasi — ulangan odamga oddiy salom
    const join = joinInviteTokenOf(ctx.match);
    if (join !== null && ctx.from) {
      const status = await api.checkStatus(ctx.from.id);
      if (status.status === 'linked') return handleLinkedStatus(ctx, status, openApp);
      return startJoinInvite(ctx, api, store, join);
    }
    return onNormalStart(ctx, api, openApp, store);
  });

  bot.on('message:contact', async (ctx) => {
    const { contact } = ctx.message;
    if (contact.user_id !== ctx.from.id) {
      await ctx.reply(t.staffInvite.notOwn, { reply_markup: shareKeyboard() });
      return;
    }

    const phone = contact.phone_number;
    await clearTypedPhone(store, ctx.from.id);
    if (await acceptPendingInvite({ ctx, api, store, phone, openApp })) return;

    await store.set(contactKey(ctx.from.id), phone, 'EX', CONTACT_TTL_S);

    const staffHandled = await handleStaffContact(ctx, api, contact, openApp);
    if (!staffHandled) {
      await handleGuardianContact({ ctx, api, phone, openApp, createRequest: false, store });
    }
  });

  // «Ota-ona sifatida soʻrov yuborish»: kontakt raqami Redis'da (10 daq) — shu bilan soʻrov
  bot.callbackQuery('guardian:request', async (ctx) => {
    await ctx.answerCallbackQuery();
    const phone = await store.get(contactKey(ctx.from.id));
    if (!phone) {
      await ctx.reply(t.parentOnboarding.welcomeBody, {
        parse_mode: 'HTML',
        reply_markup: shareKeyboard(),
      });
      return;
    }
    // T-223: yozilgan raqam — bazadagi ota-onaga avtomatik ulanmaydi, faqat admin soʻrovi
    if (await isTypedPhone(store, ctx.from.id)) return requestTypedGuardian(ctx, api, phone);
    await handleGuardianContact({ ctx, api, phone, openApp, createRequest: true, store });
  });
}
