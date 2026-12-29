import { CURRENCY, formatMoney, parseMoney } from '@lg/i18n';
import { useId } from 'react';
import { FIELD_LABEL, FIELD_WRAP } from './field-style.js';

/** Yozilganidan summa: faqat raqamlar, eng koʻpi 12 ta; boʻsh yoki (ruxsatsiz) nol — `null`. */
export function readMoney(text: string, allowZero = false): bigint | null {
  const digits = text.replace(/\D/g, '').slice(0, 12);
  const v = digits === '' ? null : parseMoney(digits);
  return v !== null && (v > 0n || allowZero) ? v : null;
}

interface Props {
  label: string;
  /** `null` — bo'sh yoki noto'g'ri. */
  value: bigint | null;
  onChange: (value: bigint | null) => void;
  hint?: string;
  error?: string | null;
  /** Nol ham qiymat (kassa sanog'i); standart — faqat musbat. */
  allowZero?: boolean;
}

/**
 * Summa maydoni (11-ux §4.8): raqamli klaviatura, yozish paytida guruhlash (U+00A0),
 * faqat musbat butun so'm (`bigint`, float yo'q — CLAUDE.md "Pul").
 */
export function MoneyInput({ label, value, onChange, hint, error, allowZero = false }: Props) {
  const id = useId();
  const shown = value === null ? '' : formatMoney(value, { withCurrency: false });
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={FIELD_LABEL}>
        {label}
      </label>
      <div className={`flex items-center px-4 ${FIELD_WRAP}`}>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          value={shown}
          onChange={(e) => onChange(readMoney(e.target.value, allowZero))}
          className="min-h-14 min-w-0 flex-1 bg-transparent text-2xl font-semibold tabular-nums text-text outline-none"
        />
        <span className="text-base text-text-muted">{CURRENCY}</span>
      </div>
      {(error ?? hint) && (
        <p
          role={error ? 'alert' : undefined}
          className={`px-1 text-sm ${error ? 'text-danger' : 'text-text-muted'}`}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
