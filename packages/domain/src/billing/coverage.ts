import { prorate } from './prorate.js';

/**
 * T-195 (BR-40): to'lov qaysi sanagacha yetadi. Oylik obuna `from` kunidan boshlab oyma-oy:
 * to'liq oylar oylik narx bo'yicha, qoldiq — keyingi oy oralig'i kunlariga mutanosib (`prorate`,
 * pastga — markaz foydasiga emas, kun butun bo'lmasa sanalmaydi). Hisob taklif; xodim tuzatadi.
 */
export interface CoverageInput {
  /** Birinchi to'lanadigan kun (`YYYY-MM-DD`). */
  from: string;
  amount: bigint;
  /** O'quvchining oylik narxi (barcha faol a'zoliklar, chegirma bilan). */
  monthlyPrice: bigint;
}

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

/** Oxirgi to'langan kun yoki `null` (bir kunga ham yetmaydi / narx noma'lum). */
export function coverageUntil({ from, amount, monthlyPrice }: CoverageInput): string | null {
  if (amount <= 0n || monthlyPrice <= 0n) return null;
  const full = amount / monthlyPrice;
  const rest = amount % monthlyPrice;
  const restStart = addMonthsClamped(from, Number(full));
  const span = (toMs(addMonthsClamped(from, Number(full) + 1)) - toMs(restStart)) / DAY_MS;
  const restDays = Number(prorate(BigInt(span), rest, monthlyPrice));
  if (full === 0n && restDays === 0) return null;
  return addDaysYmd(restStart, restDays - 1);
}

/** To'lanmagan oy qoldig'i (`YYYY-MM`, musbat summa). */
export interface OpenPeriod {
  period: string;
  outstanding: bigint;
}

export const monthEndYmd = (period: string): string =>
  addDaysYmd(addMonthsClamped(`${period}-01`, 1), -1);

const laterOf = (a: string, b: string): string => (a > b ? a : b);

/**
 * BR-40: qarzi bor o'quvchi. Pul BR-12 bo'yicha avval ochiq oylarni yopadi, shuning uchun oy o'z
 * qoldig'i to'lansa — oxirigacha to'langan (birinchi oy proporsional bo'lsa ham); yetmasa — qolgan
 * kunlarga mutanosib. Ortgani `next` (hisob yozilmagan birinchi kun) dan oylik narx bo'yicha.
 */
export function coverageWithDebt(
  p: CoverageInput & { open: readonly OpenPeriod[]; next: string },
): string | null {
  let rest = p.amount;
  let cursor = p.from;
  let until: string | null = null;
  for (const o of p.open) {
    const end = monthEndYmd(o.period);
    if (end < cursor) continue;
    const start = laterOf(cursor, `${o.period}-01`);
    if (rest < o.outstanding) {
      const span = BigInt((toMs(end) - toMs(start)) / DAY_MS + 1);
      const days = rest > 0n ? Number(prorate(span, rest, o.outstanding)) : 0;
      return days > 0 ? addDaysYmd(start, days - 1) : until;
    }
    rest -= o.outstanding;
    until = end;
    cursor = addDaysYmd(end, 1);
  }
  const from = until ? laterOf(cursor, p.next) : cursor;
  return coverageUntil({ from, amount: rest, monthlyPrice: p.monthlyPrice }) ?? until;
}
