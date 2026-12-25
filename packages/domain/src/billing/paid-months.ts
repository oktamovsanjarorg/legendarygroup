import { addMonthsClamped, monthEndYmd } from './coverage.js';
import type { FutureMonth } from './coverage-account.js';

/** Bitta oy hisobi: yozilgan va samarali to'langan summa. */
export interface MonthBill {
  billed: bigint;
  paid: bigint;
}

export interface PaidMonthsInput {
  /** Joriy oy (`YYYY-MM`). */
  current: string;
  /** Joriy va oldingi oy hisobi; hisob yo'q (yoki bekor) — `null`. */
  currentBill: MonthBill | null;
  previousBill: MonthBill | null;
  /** Hisobi hali yozilmagan, lekin avans to'liq yopgan oylar, eskisidan (`prepaidMonths`). */
  prepaid: readonly FutureMonth[];
}

export interface PaidMonths {
  status: 'paid' | 'partial';
  /** `YYYY-MM`; bir oy bo'lsa — teng. */
  from: string;
  to: string;
  /** Oxirgi to'langan kun; qisman — `null`. */
  until: string | null;
  /** `from` oyi hisobi (qisman holatda ko'rsatiladi). */
  billed: bigint;
  paid: bigint;
  /** Avans yopgan oylar soni: chek — oxirgi to'lovniki. */
  prepaid: number;
}

const shift = (period: string, n: number): string =>
  addMonthsClamped(`${period}-01`, n).slice(0, 7);
/** `from`dan boshlab uzluksiz oldindan to'langan oylar soni (oraliq qolsa — to'xtaydi). */
const runFrom = (from: string, months: readonly FutureMonth[]): number => {
  let n = 0;
  while (months[n]?.period === shift(from, n)) n++;
  return n;
};
const isPaid = (b: MonthBill): boolean => b.paid > 0n && b.paid >= b.billed;

const paidRange = (from: string, to: string, bill: MonthBill, prepaid: number): PaidMonths => ({
  status: 'paid',
  from,
  to,
  until: monthEndYmd(to),
  billed: bill.billed,
  paid: bill.paid,
  prepaid,
});

/**
 * T-529: «Dekabr to'langan» — hisob holatidan (to'lov yozuvidagi muddatdan emas). Joriy oy to'liq
 * to'langan (avans yetgan keyingi oylar bilan); qisman; oy hisobi hali yozilmagan, lekin avans
 * yetadi; joriy oy hali to'lanmagan bo'lsa — oldingi oy to'langani. Kechirilgan yoki bepul oy
 * (to'lov tegmagan) «to'langan» deyilmaydi.
 */
export function paidMonths(p: PaidMonthsInput): PaidMonths | null {
  const { current, currentBill: cur } = p;
  if (cur && isPaid(cur)) {
    const ahead = runFrom(shift(current, 1), p.prepaid);
    return paidRange(current, shift(current, ahead), cur, ahead);
  }
  if (cur && cur.paid > 0n)
    return { status: 'partial', from: current, to: current, until: null, ...cur, prepaid: 0 };
  const run = runFrom(current, p.prepaid);
  const first = p.prepaid[0];
  if (first && run > 0) {
    const bill = { billed: first.price, paid: first.price };
    return paidRange(current, shift(current, run - 1), bill, run);
  }
  const { previousBill: last } = p;
  const previous = shift(current, -1);
  return last && isPaid(last) ? paidRange(previous, previous, last, 0) : null;
}
