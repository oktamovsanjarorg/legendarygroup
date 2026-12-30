import { formatDate, formatTime, miniappMessages, toYmd } from '@lg/i18n';

const c = miniappMessages.chat;
const DAY_MS = 86_400_000;

export const hhmm = (iso: string): string => formatTime(new Date(iso));

/** «28-dekabr»; boshqa yil — yili bilan. */
const dateOf = (iso: string, today: string): string => {
  const at = new Date(iso);
  const withYear = toYmd(at).slice(0, 4) !== today.slice(0, 4);
  return formatDate(at, { withYear }).replace(',', '');
};

/** 0 — dushanba (Toshkent kuni boʻyicha). */
const weekday = (ymd: string): number => (new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7;

/** Roʻyxatda: bugun — soat, shu hafta ichida — hafta kuni («Du»), undan oldin — sana. */
export function listWhen(iso: string, today: string): string {
  const day = toYmd(new Date(iso));
  if (day === today) return hhmm(iso);
  if (Date.parse(today) - Date.parse(day) < 6 * DAY_MS) return c.weekdays[weekday(day)] ?? '';
  return dateOf(iso, today);
}

/** Yozishmadagi kun belgisi: «Bugun» yoki «28-dekabr». */
export const dayLabel = (iso: string, today: string): string =>
  toYmd(new Date(iso)) === today ? c.today : dateOf(iso, today);

const SURNAME = /(ov|ova|ev|eva|yev|yeva)$/i;

/** Ism: LG da «Familiya Ism» tartibi; teskari yozilgan boʻlsa («Nodira Rahimova») — birinchi soʻz. */
export function givenName(full: string): string {
  const [first = '', second] = full.trim().split(/\s+/);
  if (!second) return first;
  return SURNAME.test(second) && !SURNAME.test(first) ? first : second;
}

/** «Bekzodning ota-onasi», «Ali va Malikaning ota-onasi». */
export function parentOf(children: readonly string[]): string {
  const names = children.map(givenName).filter(Boolean);
  const last = names.pop();
  if (!last) return c.row.parent;
  const all = names.length > 0 ? names.join(', ') + c.row.and + last : last;
  return c.row.parentOf.replace('{names}', all);
}
