import { applyDiscounts, calculateMidMonthEnrollmentPrice } from '@lg/domain';
import type { BillingRepository } from './billing.repository.js';
import type { ActiveEnrollmentInfo } from './billing.types.js';
import type { PreparedLine } from './month-adjustments.js';

/** BR-3 (kelgan sana bo'yicha) va doimiy chegirma: a'zolikning shu oy qatori. */
export async function enrollmentLine(
  repo: Pick<BillingRepository, 'countPlannedLessons'>,
  enrollment: ActiveEnrollmentInfo,
  month: { start: string; end: string; period: string },
): Promise<PreparedLine> {
  let amount = enrollment.monthlyPrice;

  if (enrollment.startDate > month.start) {
    const total = await repo.countPlannedLessons(enrollment.groupId, month.start, month.end);
    const remaining = await repo.countPlannedLessons(
      enrollment.groupId,
      enrollment.startDate,
      month.end,
    );
    if (total > 0)
      amount = calculateMidMonthEnrollmentPrice(enrollment.monthlyPrice, remaining, total);
  }

  if (enrollment.discountPercent && enrollment.discountPercent > 0) {
    amount = applyDiscounts(amount, [
      { type: 'percent', percent: enrollment.discountPercent },
    ]).netPrice;
  }

  return {
    enrollmentId: enrollment.enrollmentId,
    amount,
    description: `${enrollment.groupName} oylik toʻlovi (${month.period})`,
    kind: 'tuition',
  };
}
