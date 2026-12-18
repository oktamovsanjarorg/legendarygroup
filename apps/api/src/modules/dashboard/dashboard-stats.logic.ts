import { addDays, endOfMonth } from '@lg/domain';

export const STATS_MONTHS = 6;
export const STATS_WEEKS = 5;

/** `YYYY-MM` ± n oy. */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/** Haftaning dushanbasi (Toshkent kuni boʻyicha). */
export function mondayOf(ymd: string): string {
  const dow = new Date(`${ymd}T00:00:00Z`).getUTCDay(); // 0 — yakshanba
  return addDays(ymd, -((dow + 6) % 7));
}

export interface StatsWindow {
  /** Eskidan yangiga; oxirgisi — joriy oy. */
  months: string[];
  /** Oʻtgan oyning 1-kuni va «shu kuni» (oy qisqa boʻlsa — oxirgi kuni). */
  prevFrom: string;
  prevTo: string;
  /** Hafta boshlari (dushanba), eskidan yangiga; oxirgisi — joriy hafta. */
  weeks: string[];
}

/** Statistika oynalari: 6 oy, oʻtgan oyning shu kuni, 5 hafta. */
export function statsWindow(today: string): StatsWindow {
  const month = today.slice(0, 7);
  const months = Array.from({ length: STATS_MONTHS }, (_, i) =>
    shiftMonth(month, i - STATS_MONTHS + 1),
  );
  const prevFrom = `${shiftMonth(month, -1)}-01`;
  const sameDay = `${prevFrom.slice(0, 8)}${today.slice(8)}`;
  const last = endOfMonth(prevFrom);
  const monday = mondayOf(today);
  return {
    months,
    prevFrom,
    prevTo: sameDay > last ? last : sameDay,
    weeks: Array.from({ length: STATS_WEEKS }, (_, i) =>
      addDays(monday, (i - STATS_WEEKS + 1) * 7),
    ),
  };
}
