import { addDaysYmd, monthEndYmd } from './coverage.js';
import { prorate } from './prorate.js';

/** Hisob yozilgan, lekin to'liq to'lanmagan oy (`billed > paid`). */
export interface OpenMonth {
  period: string;
  /** Oy boshi yoki shu oyda guruhga kelgan kun (BR-3). */
  start: string;
  billed: bigint;
  /** Samarali to'lovlar (bekor qilingani kirmaydi). */
  paid: bigint;
}

/** Hisob hali yozilmagan oy; narx — generator yozadigan summa (BR-3, Q-102, Q-103). */
export interface FutureMonth {
  period: string;
  /** Oy boshi yoki shu oyda guruhga keladigan kun. */
  start: string;
  price: bigint;
}

/** O'quvchi hisobining holati — to'lov yozuvidagi muddat emas, hisob va taqsimotlar (T-529). */
export interface CoverageAccount {
  /** Eskisidan yangisiga. */
  open: readonly OpenMonth[];
  /** Hisob yozilmagan birinchi oy boshi (oldindan to'lanadigan oy bo'lmasa — muddat shundan). */
  next: string;
  /** `next`dan boshlab narxi bor oylar; guruhdan chiqqan yoki narxi yo'q — bo'sh. */
  future: readonly FutureMonth[];
  /** Hisobga hali o'tmagan pul (avans). */
  advance: bigint;
}

export interface CoverageRange {
  from: string;
  /** `null` — bir kunga ham yetmaydi yoki narx noma'lum. */
  until: string | null;
}

/** To'lov kiritishdagi oy tugmasi. */
export interface CoverageMonth {
  period: string;
  from: string;
  until: string;
  /** Hisobi yozilgan (qarz) — aks holda oldindan to'lash. */
  billed: boolean;
  /** Shu oyning o'ziga qolgan summa. */
  left: bigint;
  /** Shu oygacha (shu oy ham) hammasini yopadigan summa: pul avval eski oyga boradi (BR-12). */
  toClose: bigint;
}

const DAY_MS = 86_400_000;
const daysBetween = (a: string, b: string): number =>
  (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS;

/** Oyning `paid` puli yetgan kunlaridan keyingi kun (kunlarga mutanosib, pastga). */
function afterPaidDays(m: OpenMonth, paid: bigint): string {
  const span = BigInt(daysBetween(m.start, monthEndYmd(m.period)) + 1);
  return addDaysYmd(m.start, Number(prorate(span, paid, m.billed)));
}

interface Slot extends OpenMonth {
  invoiced: boolean;
}

/** Avans hisob yozilganda oylarga shu tartibda o'tadi: har oyga qancha yetadi. */
function withAdvance(a: CoverageAccount): Slot[] {
  let rest = a.advance;
  return a.future.map(({ period, start, price }) => {
    const paid = rest < price ? rest : price;
    rest -= paid;
    return { period, start, billed: price, paid, invoiced: false };
  });
}

/** Avans to'liq yopgan oylar (hisobi hali yozilmagan), eskisidan. */
export const prepaidMonths = (a: CoverageAccount): FutureMonth[] => {
  const slots = withAdvance(a);
  return a.future.filter((_, i) => slots[i]?.paid === slots[i]?.billed);
};

/**
 * Avansning `[before, before + amount)` bo'lagi qaysi oylarga boradi: chekda oldindan to'langan
 * oylar. `before` — undan oldingi to'lovlar avansi (ular birinchi o'tadi).
 */
export function advanceMonths(a: CoverageAccount, before: bigint, amount: bigint): string[] {
  const end = before + amount < a.advance ? before + amount : a.advance;
  let from = 0n;
  const periods: string[] = [];
  for (const m of a.future) {
    const to = from + m.price;
    if (from < end && to > before) periods.push(m.period);
    from = to;
  }
  return periods;
}

/** To'lanmagan oylar pul boradigan tartibda (BR-12): qarz oylar, keyin oldindan. */
function unpaidMonths(a: CoverageAccount): Slot[] {
  const open = a.open.map((m) => ({ ...m, invoiced: true }));
  return [...open, ...withAdvance(a).filter((m) => m.paid < m.billed)];
}

/** Bu to'lov qaysi kundan boshlab yopadi: eng eski to'lanmagan oyning to'lanmagan kuni. */
export function coverageStart(a: CoverageAccount): string {
  const first = unpaidMonths(a)[0];
  return first ? afterPaidDays(first, first.paid) : a.next;
}

/**
 * BR-40: `amount` haqiqatda qaysi muddatni yopadi. Pul BR-12 tartibida eskisidan: oy qoldig'i
 * to'lansa — oy oxirigacha, yetmasa — kunlarga mutanosib. Pul taqsimotiga tegmaydi — faqat
 * chekdagi yozuv.
 */
export function coverageRange(a: CoverageAccount, amount: bigint): CoverageRange {
  const from = coverageStart(a);
  let rest = amount > 0n ? amount : 0n;
  let until: string | null = null;
  for (const m of unpaidMonths(a)) {
    if (rest === 0n) break;
    const left = m.billed - m.paid;
    const paid = m.paid + (rest < left ? rest : left);
    const day = paid === m.billed ? monthEndYmd(m.period) : addDaysYmd(afterPaidDays(m, paid), -1);
    if (day >= from && (until === null || day > until)) until = day;
    rest -= paid - m.paid;
  }
  return { from, until };
}

/** Tanlash uchun oylar: hamma ochiq oy, keyin `ahead` ta oldindan to'lanadigan oy. */
export function coverageMonths(a: CoverageAccount, ahead: number): CoverageMonth[] {
  let toClose = 0n;
  return unpaidMonths(a)
    .slice(0, a.open.length + ahead)
    .map((m) => {
      const left = m.billed - m.paid;
      toClose += left;
      return {
        period: m.period,
        from: m.start,
        until: monthEndYmd(m.period),
        billed: m.invoiced,
        left,
        toClose,
      };
    });
}
