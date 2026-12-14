import { formatDate, formatTime, miniappMessages, toYmd } from '@lg/i18n';
import type { CSSProperties } from 'react';

/** Telegram'ga oʻxshash koʻrinish uchun umumiy boʻlaklar (Sherzod loyihasidagidek): avatar, vaqt, fon. */
const c = miniappMessages.chat;

/** Telegram avatar ranglari: ism boʻyicha doim bir xil. */
const COLORS = ['#e17076', '#faa774', '#a695e7', '#7bc862', '#6ec9cb', '#65aadd', '#ee7aae'];

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('') || '?'
  );
}

export function TgAvatar({ id, name, size = 48 }: { id: string; name: string; size?: number }) {
  const hash = [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white select-none"
      style={{
        width: size,
        height: size,
        background: COLORS[hash % COLORS.length],
        fontSize: size * 0.38,
      }}
    >
      {initials(name)}
    </span>
  );
}

export const hhmm = (iso: string): string => formatTime(new Date(iso));

const DAY_MS = 86_400_000;
const weekday = (ymd: string): number => new Date(`${ymd}T00:00:00Z`).getUTCDay();
const daysBetween = (a: string, b: string): number =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);

/** Roʻyxatdagi vaqt: bugun — soat, shu hafta — kun nomi, eskisi — sana (Telegram kabi). */
export function listTime(iso: string, today: string): string {
  const day = toYmd(new Date(iso));
  if (day === today) return hhmm(iso);
  if (daysBetween(day, today) < 6) return c.weekdays[weekday(day)] ?? day;
  const [y = '', m = '', d = ''] = day.split('-');
  return `${d}.${m}.${y.slice(2)}`;
}

/** Chat ichidagi kun ajratgichi: «Bugun», «Kecha» yoki «12-dekabr» (boshqa yil — yili bilan). */
export function dayLabel(iso: string, today: string): string {
  const day = toYmd(new Date(iso));
  if (day === today) return c.today;
  if (daysBetween(day, today) === 1) return c.yesterday;
  const date = new Date(iso);
  return formatDate(date, { withYear: day.slice(0, 4) !== today.slice(0, 4) }).replace(',', '');
}

/** Telegram fon rasmiga oʻxshash: yumshoq yashil, mayda naqsh. */
export const WALLPAPER: CSSProperties = {
  backgroundColor: '#c9d9bf',
  backgroundImage:
    'radial-gradient(circle at 20% 30%, rgba(255,255,255,.18) 0 2px, transparent 3px), radial-gradient(circle at 70% 80%, rgba(255,255,255,.14) 0 2px, transparent 3px), radial-gradient(circle at 45% 60%, rgba(0,0,0,.035) 0 3px, transparent 4px)',
  backgroundSize: '46px 46px, 62px 62px, 38px 38px',
};

/** Chat ekrani: butun balandlik (sarlavha, aylanuvchi oʻrta, pastda yozish maydoni). */
export const FULL_HEIGHT = 'lg-chat-full flex min-h-0 flex-col';
