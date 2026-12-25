import type { RateLimit } from '../../common/rate-limit/rate-limiter.js';

const perMinute = (scope: string, limit: number): RateLimit => ({
  scope,
  limit,
  windowS: 60,
  code: 'LOGIN_RATE_LIMITED',
});

/**
 * Kirish yo'llari limitlari (07 §3). IP chegarasi ataylab keng: butun markaz bitta Wi-Fi'dan,
 * mobil operatorda ko'p odam bitta IP'dan (CGNAT) kiradi.
 */
export const LOGIN_LIMITS = {
  /** Mini App: har ochilishda 1 so'rov (ba'zan 2–3), ochiq turganida 15 daqiqada 1. */
  miniApp: perMinute('login:miniapp', 300),
  /** Web: sahifa ochilganda va access token eskirganda. */
  refresh: perMinute('login:refresh', 300),
  /** Kutayotgan bitta oyna 2 soniyada 1 so'rov = 30/daq; 900 — bir vaqtda 30 kishi. */
  poll: perMinute('login:poll', 900),
  /** `telegram/start`: IP bo'yicha va telefon bo'yicha (begona odam xabar yog'dirmasin). */
  start: perMinute('login:tg', 30),
  startPhone: perMinute('login:tg:phone', 5),
} satisfies Record<string, RateLimit>;
