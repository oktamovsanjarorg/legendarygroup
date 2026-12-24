import { formatPeriod } from './format.js';

/** Oy nomi; koʻrilayotgan oydan bir yil va undan eski boʻlsa — yili bilan (`dekabr, 2025`). */
function monthLabel(period: string, viewed: string): string {
  const index = (p: string) => Number(p.slice(0, 4)) * 12 + Number(p.slice(5, 7));
  const full = formatPeriod(period);
  return index(viewed) - index(period) >= 12 ? full : (full.split(',')[0] ?? full);
}

/** Hisob davrlari gap ichida: `noyabr`, `noyabr va dekabr`, `oktabr, noyabr va dekabr`. */
export function formatMonthList(periods: readonly string[], viewed: string): string {
  const names = [...periods].sort().map((p) => monthLabel(p, viewed));
  const last = names.pop();
  if (last === undefined) return '';
  return names.length > 0 ? `${names.join(', ')} va ${last}` : last;
}
