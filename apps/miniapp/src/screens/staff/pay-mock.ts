import type { PayMonth, PayPreview } from '../../data/staff-pay.js';

/** Story va testlar uchun hisob: oyiga 650 000. */
export const payMonth = (
  period: string,
  last: string,
  toClose: bigint,
  billed: boolean,
): PayMonth => ({
  period,
  from: `${period}-01`,
  until: `${period}-${last}`,
  billed,
  left: 650_000n,
  toClose,
});

export const DEC = payMonth('2026-12', '31', 650_000n, true);
export const JAN = payMonth('2027-01', '31', 1_300_000n, false);
export const FEB = payMonth('2027-02', '28', 1_950_000n, false);
export const MAR = payMonth('2027-03', '31', 2_600_000n, false);

export const debtPreview = (over: Partial<PayPreview> = {}): PayPreview => ({
  debt: 650_000n,
  until: '2026-12-31',
  paidUntil: '2026-11-30',
  monthlyPrice: 650_000n,
  months: [DEC, JAN, FEB, MAR],
  ...over,
});
