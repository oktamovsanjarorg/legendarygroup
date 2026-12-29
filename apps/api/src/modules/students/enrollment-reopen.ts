import { auditLogs, type EnrollmentRow, enrollments, groups, type Transaction } from '@lg/db';
import { addDays } from '@lg/domain';
import { and, eq, gt, ne, sql } from 'drizzle-orm';

/** Ko'chirib ochilgan a'zolikning eskisi — ko'chirish auditidan. */
async function transferredFrom(tx: Transaction, enrollmentId: string): Promise<string | null> {
  const [row] = await tx
    .select({ id: sql<string | null>`${auditLogs.after}->>'fromEnrollmentId'` })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.entity, 'enrollment'),
        eq(auditLogs.action, 'enrollment.transfer'),
        eq(auditLogs.entityId, enrollmentId),
      ),
    );
  return row?.id ?? null;
}

/**
 * T-542 (Q-96, Q-103): xato ko'chirish olib tashlansa eski guruhdagi a'zolik qayta ochiladi — aks
 * holda o'quvchi guruhsiz qoladi va qayta yozilganda oy ikkinchi marta hisoblanadi. `removed` —
 * o'chirilgan a'zolik. Ochilmaydi: o'zi yakunlangan edi (ketgan), guruh tugagan, yoki o'quvchi eski
 * guruhga allaqachon qayta yozilgan.
 */
export async function reopenTransferred(
  tx: Transaction,
  removed: EnrollmentRow,
): Promise<{ before: EnrollmentRow; after: EnrollmentRow } | null> {
  if (removed.endReason !== null) return null;
  const fromId = await transferredFrom(tx, removed.id);
  if (!fromId) return null;
  const [found] = await tx
    .select({ e: enrollments })
    .from(enrollments)
    .innerJoin(groups, eq(groups.id, enrollments.groupId))
    .where(
      and(
        eq(enrollments.id, fromId),
        eq(enrollments.endReason, 'transferred'),
        eq(enrollments.endDate, addDays(removed.startDate, -1)),
        ne(groups.status, 'finished'),
      ),
    )
    .for('update', { of: enrollments });
  if (!found) return null;
  const before = found.e;
  const [again] = await tx
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.studentId, before.studentId),
        eq(enrollments.groupId, before.groupId),
        ne(enrollments.id, before.id),
        gt(enrollments.startDate, before.startDate),
      ),
    )
    .limit(1);
  if (again) return null;
  const [after] = await tx
    .update(enrollments)
    .set({ endDate: null, endReason: null, endNote: null })
    .where(eq(enrollments.id, before.id))
    .returning();
  return after ? { before, after } : null;
}
