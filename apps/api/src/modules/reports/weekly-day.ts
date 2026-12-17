import { DEFAULT_WEEKLY_REPORT_DAY } from '@lg/contracts';

/** `YYYY-MM-DD` (Toshkent kuni) → ISO hafta kuni: 1 — dushanba … 7 — yakshanba. */
export function isoWeekday(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay() || 7;
}

/** T-266: faqat haftalik hisobot kuni bugun boʻlgan ota-onalar (sozlamasi yoʻq — yakshanba). */
export function dueToday<T extends { guardianUserId: string }>(
  links: readonly T[],
  days: ReadonlyMap<string, number>,
  today: number,
): T[] {
  return links.filter((l) => (days.get(l.guardianUserId) ?? DEFAULT_WEEKLY_REPORT_DAY) === today);
}
