import { miniappMessages as t } from '@lg/i18n';
import { useState } from 'react';

/**
 * Ism yonidagi baho katagi (0–5 yoki 0–100), boʻshida «–». Bosilganda ichidagisi belgilanadi:
 * yangi raqam eskisini almashtiradi. Shkaladan katta son yozilmaydi.
 */
export function GradeField(p: {
  name: string;
  value?: number;
  max: 5 | 100;
  disabled: boolean;
  onPick: (v: number) => void;
  onClear: () => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const change = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(p.max === 5 ? -1 : 0);
    if (Number(digits) > p.max) return;
    setText(digits);
    if (digits === '') p.onClear();
    else p.onPick(Number(digits));
  };
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder="–"
      aria-label={t.grades.pick.replace('{name}', p.name)}
      disabled={p.disabled}
      value={text ?? p.value ?? ''}
      onFocus={(e) => e.target.select()}
      onChange={(e) => change(e.target.value)}
      onBlur={() => setText(null)}
      className={`h-[42px] w-[46px] shrink-0 scroll-my-28 rounded-xl border bg-bg text-center text-base font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60 ${p.value === undefined ? 'border-border text-text' : 'border-primary text-link'}`}
    />
  );
}
