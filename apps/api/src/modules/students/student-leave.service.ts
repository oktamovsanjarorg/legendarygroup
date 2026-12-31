import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { LeaveStudentInput, StudentDetail } from '@lg/contracts';
import { type Database, enrollments } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, asc, eq, isNull } from 'drizzle-orm';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { EnrollmentsService } from './enrollments.service.js';
import { StudentsService } from './students.service.js';

/**
 * T-530 «Ketdi»: hamma ochiq guruhdan chiqarish va arxivlash — bitta tranzaksiyada (yo hammasi,
 * yo hech biri). Qoidalar o'sha amallarniki: Q-93, FR-STU-3, FR-STU-6; pul yozuvlariga tegmaydi.
 */
@Injectable()
export class StudentLeaveService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(EnrollmentsService) private readonly enrollments: EnrollmentsService,
    @Inject(StudentsService) private readonly students: StudentsService,
  ) {}

  leave(ctx: AuditContext, id: string, input: LeaveStudentInput): Promise<StudentDetail> {
    if (input.endDate > this.clock.today())
      throw new AppException(HttpStatus.BAD_REQUEST, 'LEAVE_IN_FUTURE');
    return this.db.transaction(async (tx) => {
      const open = await tx
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(and(eq(enrollments.studentId, id), isNull(enrollments.endReason)))
        .orderBy(asc(enrollments.id));
      for (const e of open)
        await this.enrollments.end(
          ctx,
          e.id,
          { endDate: input.endDate, reason: input.reason, note: input.note },
          tx,
        );
      return this.students.setArchived(ctx, id, 'archive', tx);
    });
  }
}
