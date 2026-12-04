import { z } from 'zod';

/** W-13 (T-204, BR-12): to'lov saqlanishidan oldin FIFO taqsimot ko'rinishi — hisob serverda. */
export const PaymentPreviewQuery = z.object({
  studentId: z.string().uuid(),
  amount: z.string().regex(/^\d{1,15}$/, 'AMOUNT_POSITIVE_DIGITS'),
});
export type PaymentPreviewQueryInput = z.infer<typeof PaymentPreviewQuery>;

export const PaymentPreviewSchema = z.object({
  /** Hozirgi umumiy qarz (ochiq qatorlar qoldig'i). */
  debt: z.string(),
  /** Oy bo'yicha (YYYY-MM) taqsimot, eng eskisidan; `closes` — oy to'liq yopiladi. */
  parts: z.array(z.object({ period: z.string(), amount: z.string(), closes: z.boolean() })),
  advance: z.string(),
  /**
   * T-195 (BR-40): taklif — bu summa bilan qaysi kundan qaysi kungacha to'langan bo'ladi
   * (`until: null` — oylik narx noma'lum yoki bir kunga yetmaydi). Xodim tuzatishi mumkin.
   */
  coverage: z.object({
    from: z.string(),
    until: z.string().nullable(),
    /** Hozir to'langan oxirgi kun (oldingi to'lovlar bo'yicha), yo'q bo'lsa `null`. */
    paidUntil: z.string().nullable(),
    monthlyPrice: z.string(),
  }),
});
export type PaymentPreview = z.infer<typeof PaymentPreviewSchema>;
