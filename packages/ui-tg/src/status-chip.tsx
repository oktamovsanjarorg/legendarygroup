import type { ReactNode } from 'react';
import { TAG_TONES } from './tag.js';

export type ChipTone = 'success' | 'danger' | 'warning' | 'muted' | 'info';

const TONES: Record<ChipTone, string> = {
  success: TAG_TONES.success,
  danger: TAG_TONES.danger,
  warning: TAG_TONES.light,
  muted: 'bg-surface text-text-muted',
  info: TAG_TONES.link,
};

/**
 * Holat belgisi: rang yagona belgi emas — ikon va matn ham (design-system §1).
 * Redesign: yangi ekranlarda `Tag` (ikonkasiz); bu komponent R-17 gacha shu koʻrinishda qoladi.
 */
export function StatusChip({
  tone,
  icon,
  size = 'md',
  children,
}: {
  tone: ChipTone;
  icon?: ReactNode;
  /** `sm` — roʻyxat qatorlarida ixcham (bir nechta belgi bir qatorga sigʻsin). */
  size?: 'sm' | 'md';
  children: ReactNode;
}) {
  const box = size === 'sm' ? 'gap-1 px-1.5 py-px text-xs' : 'h-6 gap-[5px] px-[9px] text-[13px]';
  return (
    <span
      className={`inline-flex items-center rounded-full font-medium tabular-nums ${box} ${TONES[tone]}`}
    >
      {icon}
      {children}
    </span>
  );
}
