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

/** Ixcham KPI (MS-01, FR-DASH-5): bosilsa — tegishli ro'yxat. */
export function KpiTile({ label, value, note, tone = 'default', onClick }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="@container flex min-h-24 min-w-0 flex-col items-start justify-start gap-1 rounded-xl bg-bg p-3 text-left transition-colors hover:bg-surface active:bg-surface disabled:hover:bg-bg disabled:active:bg-bg desk:border desk:border-border desk:p-4 desk:hover:border-primary/40 desk:hover:bg-bg"
    >
      <span className="text-sm text-text-muted">{label}</span>
      {/* Shrift karta kengligiga qarab (cqw): «10 000 000 soʻm» ham sigʻadi, hamma kartada qiymat
          bir qatorda — yorliq ostida (Sanjar, 2026-12-15: «Moliya»da summa kesilardi). */}
      <span
        className={`max-w-full text-[length:clamp(1rem,12.5cqw,1.5rem)] leading-tight font-bold tabular-nums desk:text-[length:clamp(1rem,12.5cqw,1.875rem)] ${TONE[tone]}`}
      >
        {value}
      </span>
      {note && <span className="text-xs text-text-muted">{note}</span>}
    </button>
  );
}
