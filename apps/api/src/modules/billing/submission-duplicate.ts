import { type Database, paymentSubmissions } from '@lg/db';
import { and, eq, gte, inArray } from 'drizzle-orm';

export interface DuplicateParams {
  studentId: string;
  amount: bigint;
  fileId?: string;
  thresholdMinutes?: number;
}

/** BR-15 Dublikat tekshiruvi: bir xil fayl yoki 10 daqiqa ichida bir xil summa. */
export async function findDuplicateSubmission(
  db: Database,
  now: Date,
  params: DuplicateParams,
): Promise<{ isDuplicate: boolean; reason?: string }> {
  const { studentId, amount, fileId, thresholdMinutes = 10 } = params;

  if (fileId) {
    const [byFile] = await db
      .select({ id: paymentSubmissions.id })
      .from(paymentSubmissions)
      .where(
        and(eq(paymentSubmissions.fileId, fileId), eq(paymentSubmissions.status, 'pending_review')),
      );
    if (byFile) return { isDuplicate: true, reason: 'Aynan shu chek fayli allaqachon yuborilgan.' };
  }

  const since = new Date(now.getTime() - thresholdMinutes * 60 * 1000);
  const [byAmountAndTime] = await db
    .select({ id: paymentSubmissions.id })
    .from(paymentSubmissions)
    .where(
      and(
        eq(paymentSubmissions.studentId, studentId),
        eq(paymentSubmissions.amountClaimed, amount),
        gte(paymentSubmissions.createdAt, since),
        inArray(paymentSubmissions.status, ['pending_review', 'confirmed']),
      ),
    );
  if (byAmountAndTime) {
    return {
      isDuplicate: true,
      reason: `So'nggi ${thresholdMinutes} daqiqa ichida shu o'quvchiga aynan shunday summa yuborilgan.`,
    };
  }
  return { isDuplicate: false };
}
