import { addMonthsClamped, monthEndYmd } from './coverage.js';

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
  /** Hisob yozilmagan birinchi kun, avans va oylik narx (BR-40). */
  next: string;
  advance: bigint;
  monthlyPrice: bigint;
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
  const full = p.monthlyPrice > 0n ? Number(p.advance / p.monthlyPrice) : 0;
  if (cur && isPaid(cur)) {
    // Avans faqat bevosita keyingi oydan boshlansa qo'shiladi (oraliq qolsa — yo'q)
    const ahead = p.next === `${shift(current, 1)}-01` ? full : 0;
    return paidRange(current, shift(current, ahead), cur, ahead);
  }
  if (cur && cur.paid > 0n)
    return { status: 'partial', from: current, to: current, until: null, ...cur, prepaid: 0 };
  if (full > 0 && p.next === `${current}-01`) {
    const bill = { billed: p.monthlyPrice, paid: p.monthlyPrice };
    return paidRange(current, shift(current, full - 1), bill, full);
  }
  const { previousBill: last } = p;
  const previous = shift(current, -1);
  return last && isPaid(last) ? paidRange(previous, previous, last, 0) : null;
}
