/**
 * Darsda baholanadigan turlar (FR-GRD-1). Alohida fayl: Mini App qobig'i shu ro'yxatni ishlatadi,
 * zod sxemalar esa ochilish kodiga qo'shilmasin (T-242).
 */
export const GRADED_KINDS = ['homework', 'activity'] as const;
export type GradedKind = (typeof GRADED_KINDS)[number];
