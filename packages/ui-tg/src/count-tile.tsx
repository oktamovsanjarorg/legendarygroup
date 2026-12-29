import type { LucideIcon } from 'lucide-react';
import { type IconTone, ToneIcon } from './icon-tone.js';

export interface CountTileProps {
  icon: LucideIcon;
  tone: IconTone;
  /** O'ngdagi katta son. */
  count: number;
  label: string;
  onClick: () => void;
}

/** Sonli katak: rangli belgi va soni bir qatorda, nomi ostida («Yangi oʻquvchilar — 2»). */
export function CountTile({ icon, tone, count, label, onClick }: CountTileProps) {
  return (
    <button
      type="button"
      aria-label={`${label}: ${count}`}
      onClick={onClick}
      className="flex min-w-0 flex-col gap-1.5 rounded-2xl bg-bg p-2.5 text-left transition-colors hover:bg-surface active:bg-surface min-[375px]:p-3 desk:border desk:border-border desk:hover:border-primary/40 desk:hover:bg-bg"
    >
      <span className="flex w-full items-center justify-between gap-1">
        <ToneIcon icon={icon} tone={tone} size="md" />
        <span className="text-[22px] leading-none font-bold text-text tabular-nums">{count}</span>
      </span>
      <span className="text-[13.5px] leading-snug break-words text-text-muted">{label}</span>
    </button>
  );
}
