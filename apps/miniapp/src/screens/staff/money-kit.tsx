import { CURRENCY, formatMoney } from '@lg/i18n';
import type { ReactNode } from 'react';

/** Puli bor sahifalarning umumiy boʻlaklari. */

export const sum = (v: bigint) => formatMoney(v, { withCurrency: false });

/** Sahifa boshidagi katta summa va ostida bir qator izoh. */
export const BigAmount = (p: { amount: bigint; note?: ReactNode }) => (
  <div className="flex flex-col items-center gap-1 text-center">
    <p className="flex items-baseline gap-2 font-bold text-text tabular-nums">
      <span className="text-[length:clamp(2rem,10vw,2.5rem)] leading-tight">{sum(p.amount)}</span>
      <span className="text-lg font-medium text-text-muted">{CURRENCY}</span>
    </p>
    {p.note && <p className="text-[15px] text-text-muted">{p.note}</p>}
  </div>
);

/** «800 000 → 720 000»: eskisi chizilgan, yangisi yashil. */
export const Change = (p: { from: bigint; to: bigint }) => (
  <span className="flex flex-col items-end gap-x-2 tabular-nums min-[375px]:flex-row min-[375px]:items-baseline">
    {p.from !== p.to && <s className="text-[15px] text-text-muted">{sum(p.from)}</s>}
    <span className="text-lg font-bold text-success">{sum(p.to)}</span>
  </span>
);

export const Amount = ({ value }: { value: bigint }) => (
  <span className="text-base font-bold whitespace-nowrap text-text tabular-nums">{sum(value)}</span>
);
