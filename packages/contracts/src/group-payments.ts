import { z } from 'zod';
import { PeriodSchema } from './billing.js';

/**
 * T-225 (Sherzod modeli): guruh + oy → kim toʻlagan, kim qarzdor; har qatorda «Toʻladi».
 * Summalar — butun soʻm satr (bigint, pul qoidasi).
 */
export const GroupPaymentsQuery = z.object({
  groupId: z.string().uuid(),
  period: PeriodSchema,
});
export type GroupPaymentsQueryInput = z.input<typeof GroupPaymentsQuery>;

export const GROUP_PAY_STATUSES = ['paid', 'partial', 'unpaid', 'none'] as const;
export type GroupPayStatus = (typeof GROUP_PAY_STATUSES)[number];

const Money = z.string().regex(/^-?\d+$/);

export const GroupPaymentRow = z.object({
  studentId: z.string(),
  fullName: z.string(),
  code: z.number(),
  phone: z.string().nullable(),
  /** Shu oy shu guruh uchun hisoblangan (chegirma bilan). */
  due: Money,
  /** Shu oy qatorlariga taqsimlangan toʻlov. */
  paid: Money,
  status: z.enum(GROUP_PAY_STATUSES),
  /**
   * Shu oyni yopish uchun summa: shu oygacha boʻlgan barcha qoldiq (BR-12 — toʻlov avval eski
   * qarzni yopadi). `0` — toʻlash kerak emas.
   */
  toClose: Money,
  /** `toClose` ichida oldingi oylardan qolgan qismi (T-527): summa nega katta — koʻrinib tursin. */
  olderDebt: Money,
  /** `toClose` qaysi oylarniki (T-530): qoldigʻi bor davrlar, eskisidan boshlab. */
  debtPeriods: z.array(PeriodSchema),
  /** Hozirgi avans: toʻlangan, lekin hali hech bir hisobga oʻtmagan pul (keyingi oyga oʻtadi). */
  advance: Money,
  /** Qaysi kungacha toʻlangan (BR-40, puldan hisoblanadi); toʻlamagan yoki qarzi borda — `null`. */
  paidUntil: z.iso.date().nullable(),
  /** `toClose` ichidagi eng eski hisob muddatidan necha kun oʻtgan (BR-20); qarzi yoʻq — `0`. */
  overdueDays: z.number().int().min(0),
});

export const GroupPaymentsResponse = z.object({
  group: z.object({ id: z.string(), name: z.string() }),
  period: z.string(),
  rows: z.array(GroupPaymentRow),
  totals: z.object({
    paidCount: z.number(),
    billedCount: z.number(),
    debtorCount: z.number(),
    collected: Money,
  }),
});

export type GroupPaymentRow = z.infer<typeof GroupPaymentRow>;
export type GroupPaymentsResponse = z.infer<typeof GroupPaymentsResponse>;
