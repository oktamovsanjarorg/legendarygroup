import { JOIN_INVITE_PREFIX, JoinInviteToken } from '@lg/contracts';
import { botMessages as t } from '@lg/i18n';
import type { Context } from 'grammy';
import type { BotStore } from './dedupe.js';
import { guardianInviteKey } from './guardian-invite.js';
import { askName, rememberName } from './join.js';
import { escapeHtml, shareKeyboard } from './keyboards.js';
import type { InternalApi } from './internal-api.js';
import { rememberJoinInvite } from './join-invite-store.js';

/** `/start st_<token>` yoki `/start g_<token>` dan token; buzuq token — `''`, boshqa — `null`. */
export function joinInviteTokenOf(startParam: string): string | null {
  const prefix = Object.values(JOIN_INVITE_PREFIX).find((p) => startParam.startsWith(p));
  if (!prefix) return null;
  const token = startParam.slice(prefix.length);
  return JoinInviteToken.safeParse(token).success ? token : '';
}

/**
 * T-558: oʻquvchining oʻz havolasi — ismi maʼlum, faqat raqam soʻraladi; guruh havolasi — ism va
 * raqam. Havolaning oʻzi hech kimni ulamaydi: qarorni server raqamga qarab qiladi.
 */
export async function startJoinInvite(
  ctx: Context,
  api: InternalApi,
  store: BotStore,
  token: string,
): Promise<void> {
  if (!ctx.from) return;
  const id = ctx.from.id;
  await store.del(guardianInviteKey(id));
  const peek = token ? await api.peekJoinInvite(token) : { kind: null };
  if (!peek.kind) {
    // Eskirgan havola yoʻlni yopmaydi: oʻquvchi havolasiz kelgandek soʻrov yuboradi
    await rememberJoinInvite(store, id, null);
    await ctx.reply(t.joinInvite.invalid);
    return askName(ctx, store);
  }
  await rememberJoinInvite(store, id, token);
  const name = peek.name ?? '';
  if (peek.kind === 'group') {
    await ctx.reply(t.joinInvite.group.replace('{group}', escapeHtml(name)), {
      parse_mode: 'HTML',
    });
    return askName(ctx, store);
  }
  await rememberName(store, id, name);
  await ctx.reply(t.joinInvite.student.replace('{name}', escapeHtml(name)), {
    parse_mode: 'HTML',
    reply_markup: shareKeyboard(),
  });
}
