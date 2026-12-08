import { GUARDIAN_INVITE_START_PREFIX, GuardianInviteToken } from '@lg/contracts';
import { botMessages as t } from '@lg/i18n';
import { type Context, type InlineKeyboard } from 'grammy';
import type { BotStore } from './dedupe.js';
import { escapeHtml, shareKeyboard } from './keyboards.js';
import type { InternalApi } from './internal-api.js';

/** Havola bosilgandan keyin raqam ulashish uchun vaqt. */
const INVITE_TTL_S = 60 * 60;
export const guardianInviteKey = (tgId: number): string => `guardian:invite:${tgId}`;

/** `/start gi_<token>` dan token; boshqa parametr — `null`. */
export function inviteTokenOf(startParam: string): string | null {
  if (!startParam.startsWith(GUARDIAN_INVITE_START_PREFIX)) return null;
  const token = startParam.slice(GUARDIAN_INVITE_START_PREFIX.length);
  return GuardianInviteToken.safeParse(token).success ? token : '';
}

/**
 * T-222: ota-ona taklif havolasini ochdi — havola tekshiriladi, token Redis'da saqlanadi
 * va raqam soʻraladi. Bogʻlash — kontakt kelganda (`acceptPendingInvite`).
 */
export async function startGuardianInvite(
  ctx: Context,
  api: InternalApi,
  store: BotStore,
  token: string,
): Promise<void> {
  if (!ctx.from) return;
  const peek = token ? await api.peekGuardianInvite(token) : { result: 'invalid' as const };
  if (peek.result !== 'valid') {
    await ctx.reply(t.guardianInvite.invalid, { reply_markup: shareKeyboard() });
    return;
  }
  await store.set(guardianInviteKey(ctx.from.id), token, 'EX', INVITE_TTL_S);
  await ctx.reply(
    t.guardianInvite.prompt.replace('{student}', escapeHtml(peek.studentName ?? '')),
    {
      parse_mode: 'HTML',
      reply_markup: shareKeyboard(),
    },
  );
}

/** Kontakt keldi: kutilayotgan taklif boʻlsa — qabul qilinadi (`true`), boʻlmasa `false`. */
export async function acceptPendingInvite({
  ctx,
  api,
  store,
  phone,
  openApp,
  verified = true,
}: {
  ctx: Context;
  api: InternalApi;
  store: BotStore;
  phone: string;
  openApp: () => InlineKeyboard;
  /** T-223: `false` — raqam qoʻlda yozilgan. */
  verified?: boolean;
}): Promise<boolean> {
  if (!ctx.from) return false;
  const key = guardianInviteKey(ctx.from.id);
  const token = await store.get(key);
  if (!token) return false;
  await store.del(key);
  const res = await api.acceptGuardianInvite({
    token,
    telegramId: ctx.from.id,
    phone,
    fullName: [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(' ') || 'Ota-ona',
    username: ctx.from.username,
    phoneVerified: verified,
  });
  const student = escapeHtml(res.studentName ?? '');
  const hide = { remove_keyboard: true } as const;
  if (res.result === 'linked' || res.result === 'already_linked') {
    const text = res.result === 'linked' ? t.guardianInvite.linked : t.guardianInvite.alreadyLinked;
    await ctx.reply(text.replace('{student}', student), { parse_mode: 'HTML', reply_markup: hide });
    await ctx.reply(t.openApp, { reply_markup: openApp() });
    return true;
  }
  const text =
    res.result === 'own_phone'
      ? t.guardianInvite.ownPhone
      : res.result === 'conflict'
        ? t.staffInvite.conflict
        : res.result === 'phone_taken'
          ? t.typedPhone.taken
          : t.guardianInvite.invalid;
  await ctx.reply(text, { reply_markup: hide });
  return true;
}
