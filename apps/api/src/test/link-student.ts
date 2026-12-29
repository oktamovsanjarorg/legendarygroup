import type { BotJoinResult } from '@lg/contracts';
import { TEST_ENV } from './env.js';
import type { TestApp } from './test-app.js';

/** Botdagi yoʻl (T-229): ism + Telegram imzolagan raqam. Raqam va ism bazadagiga mos — ulanadi. */
export async function joinOnBot(
  t: TestApp,
  telegramId: bigint,
  fullName: string,
  phone: string,
): Promise<BotJoinResult> {
  const res = await t.app.inject({
    method: 'POST',
    url: '/internal/join',
    headers: { 'x-internal-token': TEST_ENV.INTERNAL_API_TOKEN },
    payload: { telegramId: String(telegramId), fullName, phone, phoneVerified: true },
  });
  return res.json<BotJoinResult>();
}
