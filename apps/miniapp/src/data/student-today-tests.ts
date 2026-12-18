import type { MyOnlineTestItem } from '@lg/contracts';
import { actionOf } from './attempt-map.js';

/** Bugun tepasida — boshlash yoki davom ettirish mumkin boʻlgan testlar (T-263). */
export const openTests = (items: readonly MyOnlineTestItem[]): MyOnlineTestItem[] =>
  items.filter((i) => {
    const a = actionOf(i);
    return a === 'start' || a === 'continue';
  });

/** Muddat: boshlangan urinishda — urinish muddati, aks holda test yopilishi. */
export const deadlineOf = (i: MyOnlineTestItem): string | null =>
  (i.attempt?.status === 'started' ? i.attempt.deadlineAt : null) ?? i.closesAt;

/** Oxirgi baholangan natija (sana boʻyicha eng yangisi). */
export function lastResult(items: readonly MyOnlineTestItem[]): MyOnlineTestItem | null {
  const scored = items.filter((i) => i.attempt?.score);
  return [...scored].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
}

/** Qolgan vaqt: daqiqa / soat+daqiqa / kun. `null` — muddat yoʻq yoki oʻtgan. */
export function timeLeft(
  deadline: string | null,
  nowMs: number,
): { d: number; h: number; m: number } | null {
  if (!deadline) return null;
  const ms = Date.parse(deadline) - nowMs;
  if (!(ms > 0)) return null;
  const min = Math.ceil(ms / 60_000);
  return { d: Math.floor(min / 1440), h: Math.floor((min % 1440) / 60), m: min % 60 };
}
