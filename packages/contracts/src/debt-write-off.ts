import { z } from 'zod';
import { PeriodSchema } from './billing.js';

/**
 * BR-39 (T-193): qarzni hisobdan chiqarish — "hisobni noldan boshlash". Tanlangan oygacha
 * (shu oy ham) barcha to'lanmagan qoldiq kechiriladi; avans va keyingi oylar tegilmaydi.
 */
const Money = z.string().regex(/^\d{1,15}$/, 'AMOUNT_DIGITS');

export const DebtWriteOffPreviewQuery = z.object({ throughPeriod: PeriodSchema });
export type DebtWriteOffPreviewQueryInput = z.infer<typeof DebtWriteOffPreviewQuery>;

export const DebtWriteOffPreviewSchema = z.object({
  throughPeriod: PeriodSchema,
  studentCount: z.number().int().nonnegative(),
  total: Money,
  periods: z.array(
    z.object({ period: PeriodSchema, studentCount: z.number().int().nonnegative(), amount: Money }),
  ),
  students: z.array(z.object({ studentId: z.uuid(), fullName: z.string(), amount: Money })),
});
export type DebtWriteOffPreview = z.infer<typeof DebtWriteOffPreviewSchema>;

export const DebtWriteOffRequest = z.object({
  throughPeriod: PeriodSchema,
  reason: z.string().trim().min(3).max(500),
  /** Ko'rib chiqishdagi jami: o'rtada to'lov/hisob qo'shilgan bo'lsa — 409 (eskirgan ko'rinish). */
  expectedTotal: Money,
});
export type DebtWriteOffInput = z.infer<typeof DebtWriteOffRequest>;

export const DebtWriteOffResultSchema = z.object({
  studentCount: z.number().int().nonnegative(),
  total: Money,
});
export type DebtWriteOffResult = z.infer<typeof DebtWriteOffResultSchema>;
