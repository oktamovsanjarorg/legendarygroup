import { z } from 'zod';

const Sum = z.string().regex(/^-?\d+$/);

/**
 * R-02b: «Statistika» sahifasi yigʻmalari (`GET /dashboard/stats`). Sonlar hisobot API bilan bir
 * manbadan: tushum — `reports/revenue` (sof), qarz — `reports/debt-aging`.
 */
export const StatsOverview = z.object({
  /** Toshkent kuni; oylar va haftalar shu kungacha. */
  day: z.string(),
  /** `finance.view` boʻlmasa — `null`. */
  revenue: z
    .object({
      /** Oxirgi 6 oy, eskidan yangiga; tushumsiz oy — «0». Oxirgisi — joriy oy (bugungacha). */
      months: z.array(z.object({ month: z.string(), amount: Sum })),
      /** Oʻtgan oyning shu kunigacha tushum («Noyabrning shu kunida»). */
      prevToDate: Sum,
    })
    .nullable(),
  /** Oxirgi 5 hafta (dushanbadan), eskidan yangiga. Belgilangan davomat yoʻq — `percent: null`. */
  attendance: z.array(
    z.object({
      weekStart: z.string(),
      attended: z.number().int(),
      total: z.number().int(),
      percent: z.number().int().nullable(),
    }),
  ),
  students: z.object({
    active: z.number().int(),
    joined: z.number().int(),
    left: z.number().int(),
    leftPrev: z.number().int(),
  }),
  /** `billing.view` boʻlmasa — `null`. `over30` — muddati 30 kundan oshgan qarz. */
  debt: z.object({ total: Sum, debtors: z.number().int(), over30: Sum }).nullable(),
});
export type StatsOverview = z.infer<typeof StatsOverview>;
