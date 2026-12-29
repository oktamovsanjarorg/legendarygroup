import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type EnrollmentRow, enrollments, type Transaction } from '@lg/db';
import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { AuditService, SYSTEM_ACTOR } from '../../common/audit/audit.service.js';
import { EventHandlers, OutboxService } from '../outbox/index.js';
import { closeEnrollment } from './enrollment-dates.js';
import { enrollmentAudit } from './enrollments.serializer.js';

/**
 * Q-102: guruh yakunlansa ochiq a'zoliklar ham yopiladi. Ilgari ochiq qolardi: har oy hisob
 * yozilaverardi va o'quvchini arxivlab bo'lmasdi (Q-93).
 */
@Injectable()
export class GroupFinishedHandler implements OnModuleInit {
  constructor(
    @Inject(EventHandlers) private readonly events: EventHandlers,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  onModuleInit(): void {
    this.events.on('GroupFinished', 'students.group-finished', ({ payload }, tx) =>
      this.finish(payload, tx),
    );
  }

  /**
   * Ochiq a'zoliklar — `finished`; yakunlangandan keyin boshlanadigani — boshlanish kunida.
   * Keyinroqqa rejalangan ketish/ko'chirish (T-542) ham shu kunda tugaydi, sababi o'zgarmaydi: aks
   * holda ko'chish oyi eski guruhda «hisoblangan» deb yangisida ham yozilmasdi (Q-103).
   */
  private async finish(g: { groupId: string; date: string }, tx: Transaction): Promise<void> {
    const rows = await tx
      .select()
      .from(enrollments)
      .where(
        and(
          eq(enrollments.groupId, g.groupId),
          or(isNull(enrollments.endReason), gt(enrollments.endDate, g.date)),
        ),
      )
      .for('update');
    for (const e of rows) {
      const endDate = e.startDate > g.date ? e.startDate : g.date;
      if (e.endReason !== null && e.endDate === endDate) continue;
      await this.close(tx, e, endDate);
    }
  }

  private async close(tx: Transaction, e: EnrollmentRow, endDate: string): Promise<void> {
    const row = await closeEnrollment(tx, e, {
      endDate,
      endReason: e.endReason ?? 'finished',
      note: e.endReason === null ? null : e.endNote,
    });
    await this.audit.record(
      SYSTEM_ACTOR,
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
