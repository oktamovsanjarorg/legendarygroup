import type { ReactNode } from 'react';

export type TagTone = 'neutral' | 'danger' | 'success' | 'light' | 'link';

/** Fon + matn juftlari: har biri ≥ 4,5:1 (`ui-core` kontrast testlari). `light` da matn — `warning`. */
export const TAG_TONES: Record<TagTone, string> = {
  neutral: 'bg-surface text-text',
  danger: 'bg-danger-bg text-danger',
  success: 'bg-success-bg text-success',
  light: 'bg-warning-bg text-warning',
  link: 'bg-link-bg text-link',
};

/**
 * Belgi (docs/redesign/DESIGN.md «Matn»): faqat eʼtibor kerak boʻlsa — hammasi joyida boʻlsa, belgi yoʻq.
 * Ikonkasiz; `StatusChip` oʻrniga (u ekranlar koʻchirilguncha shu koʻrinishda qoladi).
 */
export function Tag({ tone = 'neutral', children }: { tone?: TagTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-6 items-center rounded-full px-[9px] text-[13px] font-medium whitespace-nowrap ${TAG_TONES[tone]}`}
    >
      {children}
    </span>
  );
}
