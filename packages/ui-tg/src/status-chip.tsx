import type { ReactNode } from 'react';

export type ChipTone = 'success' | 'danger' | 'warning' | 'muted' | 'info';

const TONES: Record<ChipTone, string> = {
  success: 'bg-success-bg text-success',
  danger: 'bg-danger-bg text-danger',
  warning: 'bg-warning-bg text-warning',
  muted: 'bg-surface-alt text-text-muted',
  info: 'bg-surface-alt text-link',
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
  const box = size === 'sm' ? 'gap-1 px-1.5 py-px text-xs' : 'gap-1 px-2 py-0.5 text-sm';
  return (
    <span
      className={`inline-flex items-center rounded-full font-medium tabular-nums ${box} ${TONES[tone]}`}
    >
      {icon}
      {children}
    </span>
  );
}
