import { enrollmentFreezes, type EnrollmentRow, type Transaction } from '@lg/db';
import { and, eq, gt, gte, lte } from 'drizzle-orm';

/**
 * Kelgan sana yozuvi. T-537: «To'liq oy» (T-532) kelgan oy uchun tanlangan — sana boshqa oyga
 * ko'chsa tanlov ergashmaydi, aks holda yangi oy kutilmaganda to'liq yozilardi.
 */
export const startPatch = (e: Pick<EnrollmentRow, 'startDate'>, startDate: string) => ({
  startDate,
  ...(e.startDate.slice(0, 7) === startDate.slice(0, 7) ? {} : { firstMonthFull: false }),
});

/** Tugash sanasidan keyingi muzlatishlar: o'chiriladi, ustidan o'tgani — qirqiladi. */
export async function clipFreezes(tx: Transaction, enrollmentId: string, endDate: string) {
  const own = eq(enrollmentFreezes.enrollmentId, enrollmentId);
  await tx.delete(enrollmentFreezes).where(and(own, gt(enrollmentFreezes.fromDate, endDate)));
  await tx
    .update(enrollmentFreezes)
    .set({ toDate: endDate })
    .where(
      and(own, lte(enrollmentFreezes.fromDate, endDate), gte(enrollmentFreezes.toDate, endDate)),
    );
}
