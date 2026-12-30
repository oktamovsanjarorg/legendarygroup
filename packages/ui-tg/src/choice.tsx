import type { ReactNode } from 'react';

interface PillsProps<T extends string> {
  label: string;
  value: T | null;
  options: readonly { value: T; label: string }[];
  /** Tanlangani qayta bosilsa — `null` (ixtiyoriy tanlov). */
  onChange: (value: T | null) => void;
}

/** Bittasini tanlash: sigʻmasa keyingi qatorga oʻtadigan tugmachalar (guruhlar). */
export function PillChoice<T extends string>(p: PillsProps<T>) {
  return (
    <div role="group" aria-label={p.label} className="flex flex-wrap gap-2">
      {p.options.map((o) => {
        const on = o.value === p.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => p.onChange(on ? null : o.value)}
            className={`min-h-11 max-w-full rounded-full px-4 py-1.5 text-left text-[15px] leading-tight font-semibold break-words transition-colors ${on ? 'bg-primary text-primary-text hover:bg-primary/90' : 'bg-bg text-text hover:bg-border/40 active:bg-border/60 desk:border desk:border-border'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

interface TilesProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; title: ReactNode; hint: string }[];
  onChange: (value: T) => void;
}

/** Ikki katak yonma-yon: katta qiymat va izohi — bittasi tanlanadi. */
export function TileChoice<T extends string>(p: TilesProps<T>) {
  return (
    <div role="radiogroup" aria-label={p.label} className="grid grid-cols-2 gap-2.5">
      {p.options.map((o) => {
        const on = o.value === p.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => p.onChange(o.value)}
            className={`flex min-h-16 min-w-0 flex-col justify-center rounded-[18px] border-2 px-3.5 py-2.5 text-left transition-colors ${on ? 'border-primary bg-primary/10' : 'border-transparent bg-bg hover:bg-border/40 active:bg-border/60 desk:border-border'}`}
          >
            <span className="text-lg leading-snug font-bold text-text tabular-nums">{o.title}</span>
            <span className="text-sm break-words text-text-muted">{o.hint}</span>
          </button>
        );
      })}
    </div>
  );
}
