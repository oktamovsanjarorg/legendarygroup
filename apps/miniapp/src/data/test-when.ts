import { formatDate, formatTime, miniappMessages as t } from '@lg/i18n';

const h = t.testsHub;
const DAY_MS = 86_400_000;
const TASHKENT_MS = 5 * 3_600_000;

const dayNo = (ms: number) => Math.floor((ms + TASHKENT_MS) / DAY_MS);

/** «bugun 20:00», «ertaga 09:00» yoki «28-dekabr 20:00» (Toshkent vaqti). */
export function whenText(iso: string, nowMs: number): string {
  const at = new Date(iso);
  const diff = dayNo(at.getTime()) - dayNo(nowMs);
  const time = formatTime(at);
  if (diff === 0) return h.today.replace('{time}', time);
  if (diff === 1) return h.tomorrow.replace('{time}', time);
  return h.onDay.replace('{day}', dayText(iso)).replace('{time}', time);
}

export const untilText = (iso: string, nowMs: number): string =>
  h.until.replace('{when}', whenText(iso, nowMs));

/** «18-dekabr»: roʻyxatda yil yozilmaydi. */
export const dayText = (iso: string): string =>
  formatDate(new Date(iso.length === 10 ? `${iso}T00:00:00+05:00` : iso), { withYear: false });

/** `datetime-local` qiymati ↔ ISO; maydon doim Toshkent vaqtida. */
export const toLocalInput = (iso: string | undefined): string =>
  iso ? new Date(Date.parse(iso) + TASHKENT_MS).toISOString().slice(0, 16) : '';
export const fromLocalInput = (value: string): string | undefined =>
  value ? `${value}:00+05:00` : undefined;
