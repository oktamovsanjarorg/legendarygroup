import { formatMoney } from '@lg/i18n';

/** Summa (`1 250 000 soʻm`, U+00A0): manfiy — jarima/qaytarish (danger), `tabular-nums`. */
export function MoneyText({
  amount,
  owed = false,
  className = '',
}: {
  amount: bigint;
  /** Qarz: qizil, lekin minussiz — «Qarz 650 000», «−650 000» emas (T-530). */
  owed?: boolean;
  className?: string;
}) {
  const tone = owed || amount < 0n ? 'text-danger' : 'text-text';
  return <span className={`tabular-nums ${tone} ${className}`}>{formatMoney(amount)}</span>;
}
