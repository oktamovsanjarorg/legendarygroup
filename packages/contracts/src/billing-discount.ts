import { z } from 'zod';

/** Chegirma saqlashdan oldin: keyingi oylar qancha boʻladi (BR-18). Yozuv yoʻq. */
export const DiscountPreviewQuery = z.object({
  enrollmentId: z.uuid(),
  percent: z.coerce.number().int().min(0).max(100),
});
export type DiscountPreviewQueryInput = z.infer<typeof DiscountPreviewQuery>;

export const DiscountPreviewSchema = z.object({
  /** Yangi oylik kuchga kiradigan birinchi oy — hisobi hali yozilmagan. */
  period: z.string(),
  before: z.string(),
  after: z.string(),
  /** Shu oyning yozilgan hisobi — oʻzgarmaydi. */
  current: z.object({ period: z.string(), amount: z.string() }).nullable(),
});
export type DiscountPreview = z.infer<typeof DiscountPreviewSchema>;
