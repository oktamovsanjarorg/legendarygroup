/** BR-50: ustoz bilan bir oylik hisob-kitob. */
export interface PayrollBalance {
  /** Hisoblandi: ishlangan + bonus − jarima (avans ayrilmagan). */
  accrued: bigint;
  /** Berildi: ushlangan avans + berilgan oylik. */
  given: bigint;
  /** Qoldi: hali berilmagan; manfiy bo'lmaydi. */
  left: bigint;
}

/**
 * BR-50: `net` — avans ushlangandan keyingi summa, `withheld` — ushlangan avans (musbat),
 * `payouts` — berilgan to'lovlar.
 */
export function payrollBalance(
  net: bigint,
  withheld: bigint,
  payouts: readonly bigint[],
): PayrollBalance {
  const paid = payouts.reduce((s, x) => s + x, 0n);
  const left = net - paid;
  return { accrued: net + withheld, given: withheld + paid, left: left > 0n ? left : 0n };
}
