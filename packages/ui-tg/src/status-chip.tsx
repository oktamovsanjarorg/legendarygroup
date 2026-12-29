import type { ReactNode } from 'react';

export type ChipTone = 'success' | 'danger' | 'warning' | 'muted' | 'info';

const TONES: Record<ChipTone, string> = {
  success: 'bg-success-bg text-success',
  danger: 'bg-danger-bg text-danger',
  warning: 'bg-warning-bg text-warning',
  muted: 'bg-surface-alt text-text-muted',
  info: 'bg-primary/10 text-link',
};

/** Holat belgisi: rang yagona belgi emas — ikon va matn ham (design-system §1). */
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
  const box =
    size === 'sm'
      ? 'gap-1 rounded-md px-1.5 py-px text-xs'
      : 'gap-1 rounded-[10px] px-2.5 py-1 text-[13.5px]';
  return (
    <span className={`inline-flex items-center font-semibold tabular-nums ${box} ${TONES[tone]}`}>
      {icon}
      {children}
    </span>
  );
}
