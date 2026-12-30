import type { LucideIcon } from 'lucide-react';
import { type IconTone, TONE_COLORS, ToneIcon } from './icon-tone.js';

/** Sarlavha yonidagi ikkinchi darajali amal: rangli belgi va nomi. Kompyuterda. */
export function DeskAction(p: {
  icon: LucideIcon;
  tone: IconTone;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={p.onClick}
      className="inline-flex h-11 shrink-0 items-center gap-2 rounded-[14px] border border-border bg-bg pr-3.5 pl-2 text-[15px] font-medium whitespace-nowrap text-text hover:border-primary/40 active:opacity-80"
    >
      <ToneIcon icon={p.icon} tone={p.tone} size="sm" />
      {p.label}
    </button>
  );
}

const R = 24;
const LENGTH = 2 * Math.PI * R;

/** Foiz halqasi va nomi (guruhning oylik oʻrtachasi). `percent` yoʻq — «—». */
export function RingTile(p: {
  percent: number | null;
  text: string;
  tone: IconTone;
  label: string;
}) {
  const share = Math.min(100, Math.max(0, p.percent ?? 0)) / 100;
  return (
    <div className="flex items-center gap-3.5 rounded-[18px] border border-border bg-bg px-4 py-3">
      <span className="relative grid size-16 shrink-0 place-items-center">
        <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle
            cx="28"
            cy="28"
            r={R}
            fill="none"
            strokeWidth="6"
            className="stroke-surface-alt"
          />
          {share > 0 && (
            <circle
              cx="28"
              cy="28"
              r={R}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              stroke={TONE_COLORS[p.tone]}
              strokeDasharray={`${share * LENGTH} ${LENGTH}`}
            />
          )}
        </svg>
        <b className="text-[13px] text-text tabular-nums">{p.text}</b>
      </span>
      <span className="text-[15px] leading-snug text-text-muted">{p.label}</span>
    </div>
  );
}
