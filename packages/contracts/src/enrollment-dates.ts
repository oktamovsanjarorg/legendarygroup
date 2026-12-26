import { z } from 'zod';

/** T-537 (FR-STU-3): kelgan va ketgan sanani tuzatish — avval ko'rib chiqish, keyin tasdiq. */

/** Markaz ochilishidan oldingi yil — yozish xatosi («0202»): oylar bir-bir hisoblanadi, chegara shart. */
export const DATES_MIN = '2020-01-01';
const IsoDate = z.iso.date().refine((d) => d >= DATES_MIN, { message: 'DATE_RANGE' });
const Sum = z.string().regex(/^\d+$/);

/** `endDate` — faqat chiqish sanasi bor a'zolikda; ochiq a'zolikda `null`. */
export const EnrollmentDatesInput = z.object({
  startDate: IsoDate,
  endDate: IsoDate.nullable(),
});

/** Oy hisobi (o'quvchining shu oydagi hamma qatori) — so'mda. */
export const DatesMonthChange = z.object({ period: z.string(), before: Sum, after: Sum });

/** `expected` — ko'rib chiqishda ko'rsatilgan oylar: o'rtada pul o'zgarsa 409, hech narsa yozilmaydi. */
export const CorrectEnrollmentDatesRequest = EnrollmentDatesInput.extend({
  expected: z.array(DatesMonthChange.pick({ period: true, after: true })),
});

export const EnrollmentDatesResult = z.object({
  /** Faqat o'zgaradigan oylar, eskisidan. */
  months: z.array(DatesMonthChange),
  debt: z.object({ before: Sum, after: Sum }),
  /** Ortiqcha to'langan pul (avans). */
  advance: z.object({ before: Sum, after: Sum }),
  /** Eski summa boshqa narx yoki chegirmada yozilgan — hozirgisida qayta hisoblandi. */
  repriced: z.boolean(),
});

export type EnrollmentDatesInput = z.infer<typeof EnrollmentDatesInput>;
export type CorrectEnrollmentDatesInput = z.infer<typeof CorrectEnrollmentDatesRequest>;
export type EnrollmentDatesResult = z.infer<typeof EnrollmentDatesResult>;
