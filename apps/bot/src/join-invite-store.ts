import type { BotStore } from './dedupe.js';

/** Raqam kelguncha (yoki «Boshqa raqamni yozish»gacha) havola esda turadi. */
const DAY_S = 24 * 60 * 60;
const inviteKey = (tg: number): string => `join:invite:${tg}`;

export const joinInviteOf = (store: BotStore, tg: number): Promise<string | null> =>
  store.get(inviteKey(tg));

export async function rememberJoinInvite(
  store: BotStore,
  tg: number,
  token: string | null,
): Promise<void> {
  if (token) await store.set(inviteKey(tg), token, 'EX', DAY_S);
  else await store.del(inviteKey(tg));
}
