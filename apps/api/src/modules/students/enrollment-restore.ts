import { HttpStatus } from '@nestjs/common';
import {
  type EnrollmentFreezeRow,
  enrollmentFreezes,
  type EnrollmentRow,
  enrollments,
  groups,
  students,
  type Transaction,
} from '@lg/db';
import { eq } from 'drizzle-orm';
import { AppException } from '../../common/errors/app.exception.js';

/** `removeMistaken` olib tashlagan narsa — arxivga va qaytarishga. */
export interface Removed {
  enrollment: EnrollmentRow;
  freezes: EnrollmentFreezeRow[];
  /** Koʻchirish bekor boʻlib ochilgan eski aʼzolikning oldingi holati. */
  reopened: EnrollmentRow | null;
  studentName: string;
  groupName: string;
}

export async function removedNames(tx: Transaction, e: EnrollmentRow) {
  const [student] = await tx
    .select({ name: students.fullName })
    .from(students)
    .where(eq(students.id, e.studentId));
  const [group] = await tx
    .select({ name: groups.name })
    .from(groups)
    .where(eq(groups.id, e.groupId));
  return { studentName: student?.name ?? '', groupName: group?.name ?? '' };
}

/** jsonb dan qaytgan vaqt ustunlari — satr. */
const revive = <T extends { createdAt: Date; updatedAt: Date }>(row: T): T => ({
  ...row,
  createdAt: new Date(row.createdAt),
  updatedAt: new Date(row.updatedAt),
});

/** Ustma-ust davr — DB EXCLUDE (arxiv 409 qaytaradi). Ochilgan eski aʼzolik yana yopiladi. */
export async function restoreRows(tx: Transaction, removed: Removed): Promise<void> {
  const { enrollment, freezes, reopened } = removed;
  const [student] = await tx
    .select({ archivedAt: students.archivedAt })
    .from(students)
    .where(eq(students.id, enrollment.studentId))
    .for('update');
  if (student?.archivedAt) throw new AppException(HttpStatus.CONFLICT, 'STUDENT_ARCHIVED');
  if (reopened) {
    const { endDate, endReason, endNote } = reopened;
    await tx
      .update(enrollments)
      .set({ endDate, endReason, endNote })
      .where(eq(enrollments.id, reopened.id));
  }
  await tx.insert(enrollments).values(revive(enrollment));
  if (freezes.length > 0) await tx.insert(enrollmentFreezes).values(freezes.map(revive));
}
