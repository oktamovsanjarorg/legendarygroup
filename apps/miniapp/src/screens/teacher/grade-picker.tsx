import { miniappMessages as t } from '@lg/i18n';
import { useState } from 'react';

const g = t.grades;

/** 0–5: oltita tugma; tanlangani to'q. */
export function FivePicker(p: {
  name: string;
  value?: number;
  disabled: boolean;
  onPick: (v: number) => void;
}) {
  return (
    <div role="radiogroup" aria-label={g.pick.replace('{name}', p.name)} className="flex gap-1.5">
      {[0, 1, 2, 3, 4, 5].map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={p.value === v}
          disabled={p.disabled}
          onClick={() => p.onPick(v)}
          className={`size-10 rounded-full text-[15px] font-semibold tabular-nums transition-colors disabled:opacity-60 ${
            p.value === v ? 'bg-primary text-primary-text' : 'bg-surface-alt text-text'
          }`}
        >
          {v}
        </button>
      ))}
    </div>
  );
}

/** 0–100: raqam maydoni — yonida «Baho» va «/100», bo'sh katak nima ekani bilinib tursin. */
export function HundredInput(p: {
  name: string;
  value?: number;
  disabled: boolean;
  onPick: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-text-muted">
      {g.label}
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={100}
        placeholder="0–100"
        aria-label={g.pick.replace('{name}', p.name)}
        disabled={p.disabled}
        value={p.value ?? ''}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (e.target.value !== '' && Number.isInteger(n) && n >= 0 && n <= 100) p.onPick(n);
        }}
        className="h-10 w-20 rounded-xl border border-border bg-bg px-3 text-right text-base tabular-nums text-text outline-none placeholder:text-text-muted/60 focus:border-primary"
      />
      <span aria-hidden>/ 100</span>
    </label>
  );
}

/**
 * 0–100, dars qatori ichida: ixcham katak, boʻshida «Baho» yozuvi. Yozish paytida matn oʻz holicha
 * (oʻchirib qayta yozsa boʻladi), 100 dan katta raqam yozilmaydi.
 */
export function GradeField(p: {
  name: string;
  value?: number;
  disabled: boolean;
  onPick: (v: number) => void;
  onClear: () => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const change = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 3);
    if (Number(digits) > 100) return;
    setText(digits);
    if (digits === '') p.onClear();
    else p.onPick(Number(digits));
  };
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder={g.label}
      aria-label={g.pick.replace('{name}', p.name)}
      disabled={p.disabled}
      value={text ?? p.value ?? ''}
      onChange={(e) => change(e.target.value)}
      onBlur={() => setText(null)}
      className="h-10 w-14 rounded-xl border border-border bg-bg px-1 text-center text-base tabular-nums text-text outline-none placeholder:text-sm placeholder:text-text-muted focus:border-primary disabled:opacity-60 min-[360px]:w-16"
    />
  );
}
