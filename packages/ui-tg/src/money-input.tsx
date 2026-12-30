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

/** Yozilgan matn → butun soʻm; boʻsh (yoki nol mumkin boʻlmasa nol) — `null`. */
function readMoney(text: string, allowZero: boolean): bigint | null {
  const digits = text.replace(/\D/g, '').slice(0, 12);
  const v = digits === '' ? null : parseMoney(digits);
  return v !== null && (v > 0n || allowZero) ? v : null;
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

/** Toʻlov oynasining bosh soni: katta, oʻrtada; ustiga bosilsa — yoziladi. */
export function BigMoneyInput(p: {
  label: string;
  value: bigint | null;
  hint?: string;
  onChange: (value: bigint | null) => void;
}) {
  const id = useId();
  const shown = p.value === null ? '' : formatMoney(p.value, { withCurrency: false });
  const size = 'text-[length:clamp(1.75rem,9.5vw,2.5rem)] leading-tight font-bold tabular-nums';
  return (
    <label htmlFor={id} className="flex cursor-text flex-col items-center">
      <span className="flex max-w-full items-baseline gap-2">
        <span className={`relative min-w-[1ch] ${size}`}>
          {/* Koʻrinmas nusxa: maydon kengligi — yozilgan son boʻyicha. */}
          <span aria-hidden className="invisible px-0.5 whitespace-pre">
            {shown || '0'}
          </span>
          <input
            id={id}
            aria-label={p.label}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={shown}
            onChange={(e) => p.onChange(readMoney(e.target.value, false))}
            className="absolute inset-0 w-full bg-transparent text-center text-text outline-none placeholder:text-text-muted/50"
          />
        </span>
        <span className="text-lg text-text-muted">{CURRENCY}</span>
      </span>
      {p.hint && <span className="text-[15px] text-text-muted">{p.hint}</span>}
    </label>
  );
}
