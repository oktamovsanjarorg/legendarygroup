import { z } from 'zod';

/** Koʻchirishdan oldin: shu oy qayerda qoladi va yangi guruh qancha (BR-4, Q-103). Yozuv yoʻq. */
export const TransferPreviewQuery = z.object({
  enrollmentId: z.uuid(),
  toGroupId: z.uuid(),
  date: z.iso.date(),
});
export type TransferPreviewQueryInput = z.infer<typeof TransferPreviewQuery>;

export const TransferPreviewSchema = z.object({
  /** Koʻchish oyining eski guruhda yozilgan hisobi — oʻzgarmaydi; yozilmagan boʻlsa `null`. */
  kept: z.object({ period: z.string(), amount: z.string() }).nullable(),
  /** Keyingi oydan yangi guruh narxi (chegirma bilan). */
  next: z.object({ period: z.string(), amount: z.string() }),
});
export type TransferPreview = z.infer<typeof TransferPreviewSchema>;

/** Muzlatishdan oldin: shu davrga nechta dars tushadi (BR-9). Yozuv yoʻq. */
export const FreezePreviewQuery = z.object({
  enrollmentId: z.uuid(),
  from: z.iso.date(),
  to: z.iso.date(),
});
export type FreezePreviewQueryInput = z.infer<typeof FreezePreviewQuery>;

export const FreezePreviewSchema = z.object({
  /** `null` — darslar jadvali bu davrga hali toʻliq tuzilmagan. */
  lessons: z.number().int().nullable(),
});
export type FreezePreview = z.infer<typeof FreezePreviewSchema>;
