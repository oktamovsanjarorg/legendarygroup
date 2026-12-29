import { HttpStatus } from '@nestjs/common';
import { enrollmentFreezes, type EnrollmentRow, enrollments, type Transaction } from '@lg/db';
import { and, eq, gt, gte, lte } from 'drizzle-orm';
import { AppException } from '../../common/errors/app.exception.js';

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

/** Tugatish + tugash sanasidan keyingi muzlatishlarni qirqish/o'chirish. */
export async function closeEnrollment(
  tx: Transaction,
  e: EnrollmentRow,
  c: { endDate: string; endReason: 'left' | 'finished' | 'transferred'; note: string | null },
): Promise<EnrollmentRow> {
  if (c.endDate < e.startDate)
    throw new AppException(HttpStatus.BAD_REQUEST, 'INVALID_DATE_RANGE', {
      startDate: e.startDate,
    });
  await clipFreezes(tx, e.id, c.endDate);
  const [row] = await tx
    .update(enrollments)
    .set({ endDate: c.endDate, endReason: c.endReason, endNote: c.note })
    .where(eq(enrollments.id, e.id))
    .returning();
  if (!row) throw new Error('enrollment yangilanmadi');
  return row;
}
