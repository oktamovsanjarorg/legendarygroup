import { addDaysYmd, addMonthsClamped, coverageUntil, monthEndYmd } from './coverage.js';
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

/** O'quvchi hisobining holati — to'lov yozuvidagi muddat emas, hisob va taqsimotlar (T-529). */
export interface CoverageAccount {
  /** Eskisidan yangisiga. */
  open: readonly OpenMonth[];
  /** Hisob yozilmagan birinchi kun. */
  next: string;
  /** Hisobga hali o'tmagan pul (avans). */
  advance: bigint;
  /** Barcha faol guruhlar narxi (chegirma bilan); `0n` — noma'lum. */
  monthlyPrice: bigint;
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

/** Avans yetgan kundan keyingi kun: hisob yozilganda avans shu oylarga o'tadi. */
function afterAdvance(a: CoverageAccount): string {
  const until = coverageUntil({ from: a.next, amount: a.advance, monthlyPrice: a.monthlyPrice });
  return until ? addDaysYmd(until, 1) : a.next;
}

/** Bu to'lov qaysi kundan boshlab yopadi: eng eski ochiq oy, qarz yo'q — avansdan keyin. */
export function coverageStart(a: CoverageAccount): string {
  const first = a.open[0];
  return first ? afterPaidDays(first, first.paid) : afterAdvance(a);
}

/**
 * BR-40: `amount` haqiqatda qaysi muddatni yopadi. Pul BR-12 tartibida: ochiq oylar eskisidan
 * (o'z qoldig'i to'lansa — oy oxirigacha, yetmasa — kunlarga mutanosib), ortgani — `next`dan oylik
 * narx bo'yicha (avans ustiga). Pul taqsimotiga tegmaydi — faqat chekdagi yozuv.
 */
export function coverageRange(a: CoverageAccount, amount: bigint): CoverageRange {
  const from = coverageStart(a);
  let rest = amount > 0n ? amount : 0n;
  let until: string | null = null;
  const reach = (day: string | null): void => {
    if (day && day >= from && (until === null || day > until)) until = day;
  };
  for (const m of a.open) {
    if (rest === 0n) break;
    const left = m.billed - m.paid;
    const paid = m.paid + (rest < left ? rest : left);
    reach(paid === m.billed ? monthEndYmd(m.period) : addDaysYmd(afterPaidDays(m, paid), -1));
    rest -= paid - m.paid;
  }
  if (rest > 0n) reach(addDaysYmd(afterAdvance({ ...a, advance: a.advance + rest }), -1));
  return { from, until };
}

/** Tanlash uchun oylar: hamma ochiq oy, keyin `ahead` ta oldindan to'lanadigan oy. */
export function coverageMonths(a: CoverageAccount, ahead: number): CoverageMonth[] {
  let toClose = 0n;
  const months: CoverageMonth[] = a.open.map((m) => {
    const left = m.billed - m.paid;
    toClose += left;
    return {
      period: m.period,
      from: m.start,
      until: monthEndYmd(m.period),
      billed: true,
      left,
      toClose,
    };
  });
  if (a.monthlyPrice <= 0n) return months;
  // Avans to'liq yopgan oylar tanlovda yo'q; qisman yopgan oyga — qolgani
  const prepaid = Number(a.advance / a.monthlyPrice);
  for (let i = prepaid; i < prepaid + ahead; i++) {
    const from = addMonthsClamped(a.next, i);
    const left = i === prepaid ? a.monthlyPrice - (a.advance % a.monthlyPrice) : a.monthlyPrice;
    toClose += left;
    months.push({
      period: from.slice(0, 7),
      from,
      until: addDaysYmd(addMonthsClamped(a.next, i + 1), -1),
      billed: false,
      left,
      toClose,
    });
  }
  return months;
}
