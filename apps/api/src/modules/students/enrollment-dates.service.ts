import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { EnrollmentDatesInput } from '@lg/contracts';
import {
  type EnrollmentRow,
  enrollments,
  groups,
  isExclusionViolation,
  students,
  type Transaction,
} from '@lg/db';
import { addDays, type Clock } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { clipFreezes, startPatch } from './enrollment-dates.js';
import { EnrollmentsService } from './enrollments.service.js';

type Dates = Pick<EnrollmentRow, 'startDate' | 'endDate'>;

/** Sanasi o'zgargan a'zolik (audit va hisob uchun). */
export interface DatesChange {
  id: string;
  before: Dates;
  after: Dates;
}

const bad = (code: 'INVALID_DATE_RANGE' | 'START_IN_FUTURE' | 'TRANSFER_DATE_RANGE') =>
  new AppException(HttpStatus.BAD_REQUEST, code);

const datesOf = (e: Dates): Dates => ({ startDate: e.startDate, endDate: e.endDate });

/**
 * T-536 (FR-STU-3): kelgan va ketgan sanani tuzatish. Guruh almashgan bo'lsa ikki guruh chegarasi
 * birga siljiydi (orada bo'sh kun ham, ustma-ust kun ham qolmaydi). Faqat billing chaqiradi: hisob
 * shu tranzaksiyada qayta yoziladi, audit ham o'sha yerda (sana va summa bitta yozuvda).
 */
@Injectable()
export class EnrollmentDatesService {
  constructor(
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(EnrollmentsService) private readonly enrollments: EnrollmentsService,
  ) {}

  /** `chain` — ko'chirish zanjiri (birinchisidan), `id` ham ichida. */
  async correct(
    tx: Transaction,
    id: string,
    next: EnrollmentDatesInput,
    chain: readonly string[],
  ): Promise<DatesChange[]> {
    const rows: EnrollmentRow[] = [];
    for (const x of chain) rows.push(await this.enrollments.lock(tx, x));
    const at = rows.findIndex((r) => r.id === id);
    const e = rows[at];
    if (!e) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    const startMoved = next.startDate !== e.startDate;
    const endMoved = next.endDate !== e.endDate;
    this.assertOwn(e, next);
    if (startMoved) await this.assertGroupOpen(tx, e, next.startDate);
    if (endMoved) await this.assertNotArchived(tx, e, next.endDate);
    const changes: DatesChange[] = [];
    if (startMoved || endMoved) changes.push(await this.write(tx, e, next));
    if (startMoved) changes.push(...(await this.movePrev(tx, rows[at - 1], next.startDate)));
    if (endMoved) changes.push(...(await this.moveNext(tx, rows[at + 1], next.endDate)));
    return changes;
  }

  /** Ko'chgan o'quvchi: oldingi guruhdan shu kundan bir kun oldin ketgan. */
  private async movePrev(tx: Transaction, prev: EnrollmentRow | undefined, start: string) {
    if (!prev) return [];
    const endDate = addDays(start, -1);
    if (endDate < prev.startDate) throw bad('TRANSFER_DATE_RANGE');
    return [await this.write(tx, prev, { startDate: prev.startDate, endDate })];
  }

  /** Keyingi guruhga ertasi kuni kelgan. */
  private async moveNext(tx: Transaction, next: EnrollmentRow | undefined, end: string | null) {
    if (!next || end === null) return [];
    const startDate = addDays(end, 1);
    if (next.endDate !== null && startDate > next.endDate) throw bad('TRANSFER_DATE_RANGE');
    this.assertStarted(next, startDate);
    return [await this.write(tx, next, { startDate, endDate: next.endDate })];
  }

  private assertOwn(e: EnrollmentRow, next: EnrollmentDatesInput): void {
    // Ochiq a'zolikni yopish — «Guruhdan chiqarish», yopiqni ochish — qayta yozish; bu yerda faqat sana.
    if ((e.endDate === null) !== (next.endDate === null)) throw bad('INVALID_DATE_RANGE');
    if (next.endDate !== null && next.startDate > next.endDate) throw bad('INVALID_DATE_RANGE');
    if (next.startDate !== e.startDate) this.assertStarted(e, next.startDate);
  }

  /** Kelgan o'quvchining sanasi kelajakka surilmaydi (hali boshlanmagan bo'lsa — mumkin). */
  private assertStarted(e: EnrollmentRow, startDate: string): void {
    const today = this.clock.today();
    if (startDate > today && e.startDate <= today) throw bad('START_IN_FUTURE');
  }

  private async assertGroupOpen(tx: Transaction, e: EnrollmentRow, startDate: string) {
    const [g] = await tx
      .select({ endDate: groups.endDate })
      .from(groups)
      .where(eq(groups.id, e.groupId));
    if (g?.endDate && startDate > g.endDate) throw bad('INVALID_DATE_RANGE');
  }

  /** Q-93: arxivdagi o'quvchi guruhda faol bo'lib qolmasin. */
  private async assertNotArchived(tx: Transaction, e: EnrollmentRow, endDate: string | null) {
    if (endDate === null || endDate <= this.clock.today()) return;
    const [s] = await tx
      .select({ archivedAt: students.archivedAt })
      .from(students)
      .where(eq(students.id, e.studentId));
    if (s?.archivedAt) throw new AppException(HttpStatus.CONFLICT, 'STUDENT_ARCHIVED');
  }

  private async write(tx: Transaction, e: EnrollmentRow, next: Dates): Promise<DatesChange> {
    try {
      await tx
        .update(enrollments)
        .set({ ...startPatch(e, next.startDate), endDate: next.endDate })
        .where(eq(enrollments.id, e.id));
    } catch (err) {
      if (isExclusionViolation(err, 'enrollments_no_overlap'))
        throw new AppException(HttpStatus.CONFLICT, 'ALREADY_ENROLLED');
      throw err;
    }
    if (next.endDate !== null && next.endDate !== e.endDate)
      await clipFreezes(tx, e.id, next.endDate);
    return { id: e.id, before: datesOf(e), after: datesOf(next) };
  }
}
