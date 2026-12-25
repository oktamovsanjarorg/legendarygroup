const DAY_MS = 86_400_000;
const toMs = (ymd: string): number => Date.parse(`${ymd}T00:00:00Z`);
const toYmd = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export function addDaysYmd(ymd: string, days: number): string {
  return toYmd(toMs(ymd) + days * DAY_MS);
}

/** `from` + n oy; oyda shu kun bo'lmasa — oy oxiri (31-yanvar + 1 = 28/29-fevral). */
export function addMonthsClamped(from: string, months: number): string {
  const [y, m, d] = from.split('-').map(Number) as [number, number, number];
  const idx = y * 12 + (m - 1) + months;
  const ny = Math.floor(idx / 12);
  const nm = idx % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return toYmd(Date.UTC(ny, nm, Math.min(d, last)));
}

export const monthEndYmd = (period: string): string =>
  addDaysYmd(addMonthsClamped(`${period}-01`, 1), -1);
