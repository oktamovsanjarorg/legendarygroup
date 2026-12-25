import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { EnrollmentDto } from '@lg/contracts';
import {
  type Database,
  enrollmentFreezes,
  type EnrollmentRow,
  enrollments,
  isExclusionViolation,
  students,
  type Transaction,
} from '@lg/db';
import { type Clock, peakConcurrency, transferSplit } from '@lg/domain';
import { and, asc, eq, gt, gte, isNull, lte } from 'drizzle-orm';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { GroupsQueryService } from '../org/index.js';
import { OutboxService } from '../outbox/index.js';
import { enrollmentAudit, enrollmentSpan, toEnrollment } from './enrollments.serializer.js';

interface EnrollInput {
  studentId: string;
  groupId: string;
  startDate: string;
  discountPercent?: number | null;
  firstMonthFull?: boolean;
}

/**
 * Guruhga yozish, chiqarish, ko'chirish (T-106, FR-STU-3). Sig'im — guruh qatori qulflangan
 * holda tekshiriladi (parallel yozilishda ham oshmaydi); takroriy davr — DB EXCLUDE.
 */
@Injectable()
export class EnrollmentsService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  /** `outer` — chaqiruvchi tranzaksiyasi ichida (savepoint), masalan lidni aylantirish (T-107). */
  async enroll(ctx: AuditContext, input: EnrollInput, outer?: Transaction): Promise<EnrollmentDto> {
    return this.mapOverlap(() =>
      (outer ?? this.db).transaction(async (tx) => {
        // T-532: tanlov faqat joriy oyda kelganga; boshqa oyga keyin tuzatilsa kutilmagan summa chiqmasin
        const current = input.startDate.slice(0, 7) === this.clock.today().slice(0, 7);
        const firstMonthFull = current && (input.firstMonthFull ?? false);
        const { row, groupName } = await this.insert(tx, { ...input, firstMonthFull });
        await this.audit.record(
          ctx,
          {
            action: 'enrollment.create',
            entity: 'enrollment',
            entityId: row.id,
            after: enrollmentAudit(row),
          },
          tx,
        );
        await this.outbox.publish(
          'EnrollmentCreated',
          { enrollmentId: row.id, studentId: row.studentId },
          tx,
        );
        return toEnrollment(row, groupName, [], this.clock.today());
      }),
    );
  }

  /**
   * T-145: tizimga o'tishda haqiqiy kelgan sana (guruh ochilgan sanadan oldin ham bo'lishi mumkin).
   * Faqat hisob yozilmagan o'quvchi uchun — chaqiruvchi (billing setup) o'z tranzaksiyasida tekshiradi.
   */
  async correctStartDate(ctx: AuditContext, id: string, startDate: string, tx: Transaction) {
    const e = await this.lock(tx, id);
    if (startDate > this.clock.today() || (e.endDate !== null && startDate > e.endDate))
      throw new AppException(HttpStatus.BAD_REQUEST, 'INVALID_DATE_RANGE', { endDate: e.endDate });
    if (startDate === e.startDate) return e;
    await tx.update(enrollments).set({ startDate }).where(eq(enrollments.id, id));
    const before = { startDate: e.startDate };
    await this.audit.record(
      ctx,
      {
        action: 'enrollment.start_corrected',
        entity: 'enrollment',
        entityId: id,
        before,
        after: { startDate },
      },
      tx,
    );
    return { ...e, startDate };
  }

  /**
   * Xato yozilgan a'zolikni o'chirish (Q-96). Faqat billing chaqiradi — o'z tranzaksiyasida
   * to'lov tegmaganini tekshirib, hisob qatorlarini 0 qilgandan keyin.
   */
  async removeMistaken(ctx: AuditContext, id: string, tx: Transaction): Promise<void> {
    const e = await this.lock(tx, id);
    await tx.delete(enrollmentFreezes).where(eq(enrollmentFreezes.enrollmentId, id));
    await tx.delete(enrollments).where(eq(enrollments.id, id));
    const before = { studentId: e.studentId, groupId: e.groupId, startDate: e.startDate };
    await this.audit.record(
      ctx,
      { action: 'enrollment.removed', entity: 'enrollment', entityId: id, before, after: null },
      tx,
    );
  }

  /** Chiqarish (ketdi/tugatdi); kelajakdagi sana — rejalashtirilgan chiqish. `outer` — «Ketdi» (T-530). */
  async end(
    ctx: AuditContext,
    id: string,
    input: { endDate: string; reason: 'left' | 'finished'; note: string | null },
    outer?: Transaction,
  ): Promise<EnrollmentDto> {
    return (outer ?? this.db).transaction(async (tx) => {
      const current = await this.lockOpen(tx, id);
      const row = await this.close(tx, current, { ...input, endReason: input.reason });
      await this.audit.record(
        ctx,
        {
          action: 'enrollment.end',
          entity: 'enrollment',
          entityId: id,
          before: enrollmentAudit(current),
          after: enrollmentAudit(row),
        },
        tx,
      );
      await this.outbox.publish(
        'EnrollmentEnded',
        { enrollmentId: row.id, studentId: row.studentId },
        tx,
      );
      return this.dto(tx, row);
    });
  }

  /** Guruh yakunlandi (Q-102): ochiq a'zoliklar `finished`; yakunlangandan keyin boshlanadigani — boshlanish kunida. */
  async finishGroup(
    ctx: AuditContext,
    g: { groupId: string; date: string },
    tx: Transaction,
  ): Promise<void> {
    const open = await tx
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.groupId, g.groupId), isNull(enrollments.endReason)))
      .for('update');
    for (const e of open) {
      const row = await this.close(tx, e, {
        endDate: e.startDate > g.date ? e.startDate : g.date,
        endReason: 'finished',
        note: null,
      });
      await this.audit.record(
        ctx,
        {
          action: 'enrollment.end',
          entity: 'enrollment',
          entityId: e.id,
          before: enrollmentAudit(e),
          after: enrollmentAudit(row),
        },
        tx,
      );
      await this.outbox.publish(
        'EnrollmentEnded',
        { enrollmentId: row.id, studentId: row.studentId },
        tx,
      );
    }
  }

  /** Ko'chirish: eski `date - 1` da (`transferred`), yangi guruhda `date` dan; chegirma saqlanadi. */
  async transfer(
    ctx: AuditContext,
    id: string,
    input: { toGroupId: string; date: string; note: string | null },
  ): Promise<EnrollmentDto> {
    return this.mapOverlap(() =>
      this.db.transaction(async (tx) => {
        const current = await this.lockOpen(tx, id);
        if (current.groupId === input.toGroupId)
          throw new AppException(HttpStatus.CONFLICT, 'SAME_GROUP');
        const { endOld, startNew } = transferSplit(input.date);
        await this.close(tx, current, {
          endDate: endOld,
          endReason: 'transferred',
          note: input.note,
        });
        const { row, groupName } = await this.insert(tx, {
          studentId: current.studentId,
          groupId: input.toGroupId,
          startDate: startNew,
          discountPercent: current.discountPercent,
        });
        await this.audit.record(
          ctx,
          {
            action: 'enrollment.transfer',
            entity: 'enrollment',
            entityId: row.id,
            before: enrollmentAudit(current),
            after: { ...enrollmentAudit(row), fromEnrollmentId: current.id },
          },
          tx,
        );
        return toEnrollment(row, groupName, [], this.clock.today());
      }),
    );
  }

  private async insert(tx: Transaction, input: EnrollInput) {
    const [student] = await tx
      .select({ archivedAt: students.archivedAt })
      .from(students)
      .where(eq(students.id, input.studentId))
      .for('update');
    if (!student)
      throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR', { field: 'studentId' });
    if (student.archivedAt) throw new AppException(HttpStatus.CONFLICT, 'STUDENT_ARCHIVED');
    const group = await this.groups.lockForEnrollment(tx, input.groupId);
    if (!group)
      throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR', { field: 'groupId' });
    if (group.status === 'finished') throw new AppException(HttpStatus.CONFLICT, 'GROUP_FINISHED');
    // Q-95: guruh tizimda ochilishidan oldin kelgan bo'lishi mumkin (tizimga o'tish) — faqat tugashdan keyin emas.
    if (group.endDate && input.startDate > group.endDate)
      throw new AppException(HttpStatus.BAD_REQUEST, 'INVALID_DATE_RANGE', {
        startDate: group.startDate,
        endDate: group.endDate,
      });
    const existing = await tx.select().from(enrollments).where(eq(enrollments.groupId, group.id));
    const window = { from: input.startDate, to: group.endDate };
    if (peakConcurrency(existing.map(enrollmentSpan), window) >= group.maxStudents)
      throw new AppException(HttpStatus.CONFLICT, 'GROUP_FULL', { capacity: group.maxStudents });
    const [row] = await tx.insert(enrollments).values(input).returning();
    if (!row) throw new Error('enrollment yaratilmadi');
    return { row, groupName: group.name };
  }

  /** Tugatish + tugash sanasidan keyingi muzlatishlarni qirqish/o'chirish. */
  private async close(
    tx: Transaction,
    e: EnrollmentRow,
    c: { endDate: string; endReason: 'left' | 'finished' | 'transferred'; note: string | null },
  ): Promise<EnrollmentRow> {
    if (c.endDate < e.startDate)
      throw new AppException(HttpStatus.BAD_REQUEST, 'INVALID_DATE_RANGE', {
        startDate: e.startDate,
      });
    const own = eq(enrollmentFreezes.enrollmentId, e.id);
    await tx.delete(enrollmentFreezes).where(and(own, gt(enrollmentFreezes.fromDate, c.endDate)));
    await tx
      .update(enrollmentFreezes)
      .set({ toDate: c.endDate })
      .where(
        and(
          own,
          lte(enrollmentFreezes.fromDate, c.endDate),
          gte(enrollmentFreezes.toDate, c.endDate),
        ),
      );
    const [row] = await tx
      .update(enrollments)
      .set({ endDate: c.endDate, endReason: c.endReason, endNote: c.note })
      .where(eq(enrollments.id, e.id))
      .returning();
    if (!row) throw new Error('enrollment yangilanmadi');
    return row;
  }

  async lock(tx: Transaction, id: string): Promise<EnrollmentRow> {
    const [e] = await tx.select().from(enrollments).where(eq(enrollments.id, id)).for('update');
    if (!e) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    return e;
  }

  /** Yakunlanmagan (chiqish sababi qo'yilmagan) enrollment. */
  async lockOpen(tx: Transaction, id: string): Promise<EnrollmentRow> {
    const e = await this.lock(tx, id);
    if (e.endReason !== null) throw new AppException(HttpStatus.CONFLICT, 'ENROLLMENT_ENDED');
    return e;
  }

  async dto(tx: Transaction, e: EnrollmentRow): Promise<EnrollmentDto> {
    const freezes = await tx
      .select()
      .from(enrollmentFreezes)
      .where(eq(enrollmentFreezes.enrollmentId, e.id))
      .orderBy(asc(enrollmentFreezes.fromDate));
    const names = await this.groups.namesOf([e.groupId]);
    return toEnrollment(e, names.get(e.groupId) ?? '—', freezes, this.clock.today());
  }

  private async mapOverlap<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (err) {
      if (isExclusionViolation(err, 'enrollments_no_overlap'))
        throw new AppException(HttpStatus.CONFLICT, 'ALREADY_ENROLLED');
      throw err;
    }
  }
}
