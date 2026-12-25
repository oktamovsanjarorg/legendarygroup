import { z } from 'zod';
import { COVERAGE_RANGE_ISSUE, coverageRangeOk } from './billing.js';

export const COVERAGE_VERDICTS = ['ok', 'short', 'long', 'impossible'] as const;

/** W-13 (T-204, BR-12): to'lov saqlanishidan oldin FIFO taqsimot ko'rinishi — hisob serverda. */
export const PaymentPreviewQuery = z
  .object({
    studentId: z.string().uuid(),
    amount: z.string().regex(/^\d{1,15}$/, 'AMOUNT_POSITIVE_DIGITS'),
    /** T-527: xodim yozgan muddat — summaga mosligi tekshiriladi (`coverage.fit`). */
    coversFrom: z.iso.date().optional(),
    coversUntil: z.iso.date().optional(),
  })
  .refine(coverageRangeOk, COVERAGE_RANGE_ISSUE);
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
    /**
     * T-527: xodim yozgan muddat summaga mosmi (`null` — muddat yozilmagan). `impossible` —
     * saqlanmaydi (400 `COVERAGE_TOO_LONG`); `short`/`long` — faqat ogohlantirish.
     */
    fit: z
      .object({
        verdict: z.enum(COVERAGE_VERDICTS),
        /** Summa yetadigan oxirgi kun; `null` — bir kunga ham yetmaydi yoki narx noma'lum. */
        enoughUntil: z.string().nullable(),
      })
      .nullable(),
  }),
});
export type PaymentPreview = z.infer<typeof PaymentPreviewSchema>;
