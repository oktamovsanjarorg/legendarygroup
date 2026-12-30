import { Inject, Injectable } from '@nestjs/common';
import { type Database, notifications, teacherComments } from '@lg/db';
import { type Clock, isNoticeFresh } from '@lg/domain';
import { absenceDayLabel } from '@lg/i18n';
import { and, eq, inArray, like, sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { NotificationsService } from '../notifications/index.js';
import { AbsencePeopleRepository } from './absence-people.repository.js';
import { AbsenceReasonsRepository } from './absence-reasons.repository.js';

/**
 * BR-31b: davomat bilan birga yozilgan ustoz izohi ota-ona botiga boradi (oʻquvchi kelgan boʻlsa
 * ham). «Kelmadi/kechikdi» xabari shu izohni allaqachon olib borgan boʻlsa — takrorlanmaydi.
 */
@Injectable()
export class CommentNoticeService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(AbsencePeopleRepository) private readonly people: AbsencePeopleRepository,
    @Inject(AbsenceReasonsRepository) private readonly reasons: AbsenceReasonsRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async send(commentId: string): Promise<void> {
    const comment = await this.guardianComment(commentId);
    if (!comment?.lessonId) return;
    const { lessonId, studentId, text } = comment;
    const lesson = await this.reasons.lessonInfo(lessonId, studentId);
    // BR-31: xabar faqat bugungi va kechagi dars uchun; eskisi ilovada koʻrinadi.
    if (!lesson || !isNoticeFresh(lesson.date, this.clock.now())) return;

    const told = await this.alreadyTold(lessonId, studentId, text);
    const parents = (await this.people.recipientsOf(studentId)).filter(
      (r) => !r.self && r.onTelegram && !told.has(r.userId),
    );
    for (const { userId } of parents) {
      await this.notifications.notify({
        userId,
        type: 'grade_recorded',
        audience: 'guardian',
        payload: {
          studentId,
          studentName: lesson.studentName,
          groupName: lesson.groupName,
          when: absenceDayLabel(lesson.date, this.clock.today()),
          comment: text,
        },
        dedupeKey: `cmt:${commentId}:${userId}`,
        branchId: lesson.branchId,
      });
    }
  }

  private async guardianComment(id: string) {
    const [row] = await this.db
      .select({
        lessonId: teacherComments.lessonId,
        studentId: teacherComments.studentId,
        text: teacherComments.text,
      })
      .from(teacherComments)
      .where(and(eq(teacherComments.id, id), eq(teacherComments.visibility, 'guardian')));
    return row ?? null;
  }

  /** Davomat xabarida shu izohni koʻrgan (yoki koʻradigan) ota-onalar. */
  private async alreadyTold(
    lessonId: string,
    studentId: string,
    text: string,
  ): Promise<Set<string>> {
    const rows = await this.db
      .select({ userId: notifications.userId })
      .from(notifications)
      .where(
        and(
          like(notifications.dedupeKey, `att:${lessonId}:${studentId}:%`),
          inArray(notifications.status, ['sent', 'queued']),
          sql`${notifications.payload}->>'comment' = ${text}`,
        ),
      );
    return new Set(rows.map((r) => r.userId));
  }
}
