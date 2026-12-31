import { formatDate, miniappMessages as t } from '@lg/i18n';
import { addDays, atTashkent, TASHKENT_OFFSET_MS } from './time.js';

/** `3-noyabr`; boshqa yil boʻlsa — `3-noyabr, 2025`. */
export const dayText = (ymd: string, today: string): string =>
  formatDate(atTashkent(ymd, '12:00'), { withYear: ymd.slice(0, 4) !== today.slice(0, 4) });

const monthIndex = (ymd: string) => Number(ymd.slice(0, 4)) * 12 + Number(ymd.slice(5, 7));

/** `31-yanvargacha`; bir yil va undan uzoq boʻlsa — `2027-yil 31-yanvargacha` (adashtirmasin). */
export function untilText(ymd: string, today: string): string {
  const day = t.payPanel.until.replace(
    '{date}',
    formatDate(atTashkent(ymd, '12:00'), { withYear: false }),
  );
  const far = Math.abs(monthIndex(ymd) - monthIndex(today)) >= 12;
  return far ? `${ymd.slice(0, 4)}-yil ${day}` : day;
}

/** Vaqt belgisining kuni (Toshkent): «bugun», «kecha», aks holda «3-noyabr». */
export function agoText(iso: string, today: string): string {
  const ymd = new Date(Date.parse(iso) + TASHKENT_OFFSET_MS).toISOString().slice(0, 10);
  if (ymd === today) return t.lessonDays.today;
  return ymd === addDays(today, -1) ? t.lessonDays.yesterday : dayText(ymd, today);
}
