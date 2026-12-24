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
   * T-195/T-529 (BR-40): shu summa haqiqatda qaysi muddatni yopadi — chekka shu yoziladi
   * (`until: null` — oylik narx noma'lum yoki bir kunga yetmaydi).
   */
  coverage: z.object({
    from: z.string(),
    until: z.string().nullable(),
    /** Hisob bo'yicha to'langan oxirgi kun; hali to'lov yo'q — `null`. */
    paidUntil: z.string().nullable(),
    monthlyPrice: z.string(),
    /** T-529: oy tugmalari — hamma qarz oylar (eskisidan), keyin oldindan to'lanadigan oylar. */
    months: z.array(
      z.object({
        period: z.string(),
        from: z.string(),
        until: z.string(),
        /** `true` — hisobi yozilgan qarz oy. */
        billed: z.boolean(),
        /** Shu oyning o'ziga qolgan summa. */
        left: z.string(),
        /** Shu oygacha hammasini yopadigan summa (BR-12: avval eski oy). */
        toClose: z.string(),
      }),
    ),
  }),
});
export type PaymentPreview = z.infer<typeof PaymentPreviewSchema>;
