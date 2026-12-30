import { latinText } from '@lg/domain';

/** Lotin va (lotinga oʻtkazilgan) ruscha nomlar boshi: «dekabr», «декабря» → `dek`. */
const MONTHS = 'yan fev mar apr may iyun iyul avg sen okt noy dek'.split(' ');
const month = (word: string): number => MONTHS.findIndex((m) => word.startsWith(m)) + 1;

const ymd = (y: number, m: number, d: number): string | null => {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d
    ? date.toISOString().slice(0, 10)
    : null;
};

/** «21-dekabr», «21 декабря 2026», «21.12» → sana. Yili yozilmagan boʻlsa — `near`ga eng yaqini. */
export function parseExamDate(raw: string, near: string): string | null {
  const text = latinText(raw);
  const words = /^(\d{1,2}) ([a-z]+)(?: (\d{4}))?\b/.exec(text);
  const digits = /^(\d{1,2}) (\d{1,2})(?: (\d{4}))?$/.exec(text);
  const [, d, m, y] = words ?? digits ?? [];
  const mon = words ? month(m ?? '') : Number(m);
  if (!d || !mon || mon > 12) return null;
  if (y) return ymd(Number(y), mon, Number(d));
  const year = Number(near.slice(0, 4));
  const gap = (v: string) => Math.abs(Date.parse(v) - Date.parse(near));
  const options = [year - 1, year, year + 1].flatMap((v) => ymd(v, mon, Number(d)) ?? []);
  return options.sort((a, b) => gap(a) - gap(b))[0] ?? null;
}
