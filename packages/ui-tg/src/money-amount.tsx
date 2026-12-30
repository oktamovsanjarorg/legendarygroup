import { CURRENCY, formatMoney } from '@lg/i18n';
import { useId } from 'react';
import { readMoney } from './money-input.js';

/** Uzun summa 320 px ekranga ham sigʻsin. */
const sizeOf = (length: number): string =>
  length <= 9 ? 'text-[40px]' : length <= 11 ? 'text-[34px]' : 'text-[26px]';

/**
 * Sahifaning asosiy summasi: oʻrtada katta yozuv, ustiga bosilsa — tahrir (raqamli klaviatura).
 * Oddiy forma maydoni — `MoneyInput`.
 */
export function MoneyAmount(p: {
  label: string;
  /** `null` — hali yozilmagan. */
  value: bigint | null;
  onChange: (value: bigint | null) => void;
  hint: string;
}) {
  const id = useId();
  const shown = p.value === null ? '' : formatMoney(p.value, { withCurrency: false });
  return (
    <div className="flex flex-col items-center gap-1 text-center desk:rounded-[18px] desk:border desk:border-border desk:bg-bg desk:px-4 desk:py-5">
      <label
        htmlFor={id}
        className={`flex max-w-full cursor-text items-baseline justify-center gap-2 rounded-2xl px-3 leading-tight font-bold text-text tabular-nums ${sizeOf(shown.length)}`}
      >
        {/* Maydon eni yozilgan son bilan bir xil: koʻrinmas nusxa oʻlchab beradi. */}
        <span className="relative inline-block min-w-[1.2ch] px-0.5">
          <span aria-hidden className="invisible whitespace-pre">
            {shown || '0'}
          </span>
          <input
            id={id}
            aria-label={p.label}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={shown}
            onChange={(e) => p.onChange(readMoney(e.target.value))}
            className="absolute inset-0 w-full bg-transparent text-center outline-none placeholder:text-text-muted/60"
          />
        </span>
        <span className="text-lg font-medium text-text-muted">{CURRENCY}</span>
      </label>
      <p className="text-[15px] text-text-muted">{p.hint}</p>
    </div>
  );
}
