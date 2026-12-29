import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: ReactNode;
  /** Qo'shimcha qator (masalan, "kecha: 82%"). */
  note?: string;
  tone?: 'default' | 'success' | 'danger' | 'warning';
  onClick?: () => void;
}

const TONE = {
  default: 'text-text',
  success: 'text-success',
  danger: 'text-danger',
  warning: 'text-warning',
};

/** Koʻrsatkich katagi (FR-DASH-5): bosilsa — tegishli ro'yxat. */
export function KpiTile({ label, value, note, tone = 'default', onClick }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="@container flex min-w-0 flex-col items-start justify-start gap-0.5 rounded-2xl bg-bg px-3.5 py-3 text-left transition-colors hover:bg-surface active:bg-surface disabled:hover:bg-bg disabled:active:bg-bg desk:border desk:border-border desk:p-4 desk:hover:border-primary/40 desk:hover:bg-bg"
    >
      <span className="order-1 text-sm leading-snug text-text-muted">{label}</span>
      {/* Son tepada, nomi ostida (egasi, 2026-12-29) — ekran oʻquvchisi esa avval nomini oʻqiydi. Shrift karta kengligiga qarab (cqw): «10 000 000 soʻm» ham sigʻadi, hamma kartada qiymat
          bir qatorda (Sanjar, 2026-12-15: «Moliya»da summa kesilardi). */}
      <span
        className={`max-w-full text-[length:clamp(1rem,13cqw,1.5rem)] leading-tight font-bold tabular-nums desk:text-[length:clamp(1rem,12.5cqw,1.875rem)] ${TONE[tone]}`}
      >
        {value}
      </span>
      {note && <span className="order-2 text-xs text-text-muted">{note}</span>}
    </button>
  );
}
