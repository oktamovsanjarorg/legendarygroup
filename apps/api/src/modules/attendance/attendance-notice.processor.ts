import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { DEFAULT_SYSTEM_SETTINGS, PenaltyConfigSchema } from '@lg/contracts';
import { type Clock, isNoticeFresh, shouldNotifyAbsenceOrLate } from '@lg/domain';
import {
  attendance,
  type Database,
  groups,
  guardians,
  lessons,
  notifications,
  studentGuardians,
  students,
  teacherComments,
} from '@lg/db';
import { absenceDayLabel } from '@lg/i18n';
import { and, desc, eq, inArray, like } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { NotificationsService } from '../notifications/index.js';
import { SettingsService } from '../settings/index.js';
import { AbsenceAskService } from './absence-ask.service.js';
import { CommentNoticeService } from './comment-notice.service.js';

export interface AttendanceNoticeJobData {
  lessonId: string;
  studentId: string;
  /** Tuzatish xabari (tunda yozilgani ertalab ketadi); bo'lmasa — "kelmadi/kechikdi". */
  correction?: boolean;
}

/** BR-31b: ustoz izohi — davomat xabari bilan bitta navbatda. */
export interface CommentNoticeJobData {
  commentId: string;
}

@Injectable()
export class AttendanceNoticeProcessor {
  private readonly logger = new Logger(AttendanceNoticeProcessor.name);

  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(AbsenceAskService) private readonly asks: AbsenceAskService,
    @Inject(CommentNoticeService) private readonly comments: CommentNoticeService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Optional() @Inject(SettingsService) private readonly settings?: SettingsService,
  ) {}

  /** BR-10: kech qolish chegarasi — guruh sozlamasi ustun (BR-8 jarimasi bilan bir xil), aks holda markaz. */
  private async lateThreshold(groupConfig: Record<string, unknown> | null): Promise<number> {
    const base = this.settings
      ? (await this.settings.getSettings()).penaltyConfig
      : DEFAULT_SYSTEM_SETTINGS.penaltyConfig;
    const own = PenaltyConfigSchema.partial().safeParse(groupConfig ?? {});
    return (own.success ? own.data.lateThresholdMin : undefined) ?? base.lateThresholdMin;
  }

  /**
   * BR-31 3 daqiqalik tuzatish oynasi o'tgach davomat holati qayta tekshiriladi: «kelmadi» —
   * ota-ona va o'quvchidan sababi so'raladi (BR-31a); chegaradan ko'p kechikish — ota-onaga xabar;
   * oyna ichida "keldi"ga tuzatilgan bo'lsa — hech kimga hech narsa.
   */
  async process(data: AttendanceNoticeJobData | CommentNoticeJobData): Promise<void> {
    if ('commentId' in data) return this.comments.send(data.commentId);
    const { lessonId, studentId } = data;
    if (data.correction) return this.correct(data);
    const current = await this.currentMark(data);
    if (!current) {
      this.logger.warn({ lessonId, studentId }, 'Davomat yozuvi topilmadi');
      return;
    }
    // BR-31a: eski dars davomati qo'lda tuzatildi — endi xabar yuborish kech.
    if (!isNoticeFresh(current.date, this.clock.now())) return;

    if (current.status === 'absent') {
      const comment = await this.guardianComment(lessonId, studentId);
      await this.asks.askFirst({ lessonId, studentId, comment });
      return;
    }
    const threshold = await this.lateThreshold(current.penaltyConfig);
    if (shouldNotifyAbsenceOrLate(current, threshold)) {
      await this.notifyLate(data, current);
      return;
    }
    // BR-31: Agar 3 daqiqalik oyna ichida o'quvchi "keldi"ga o'zgargan bo'lsa — xabar bekor!
    this.logger.log(
      { lessonId, studentId, status: current.status },
      'Davomat oyna ichida tuzatilgan, xabar bekor qilindi',
    );
  }

  private async currentMark({ lessonId, studentId }: AttendanceNoticeJobData) {
    const [row] = await this.db
      .select({
        status: attendance.status,
        lateMinutes: attendance.lateMinutes,
        studentName: students.fullName,
        groupName: groups.name,
        date: lessons.date,
        branchId: groups.branchId,
        penaltyConfig: groups.penaltyConfig,
      })
      .from(attendance)
      .innerJoin(lessons, eq(lessons.id, attendance.lessonId))
      .innerJoin(groups, eq(groups.id, lessons.groupId))
      .innerJoin(students, eq(students.id, attendance.studentId))
      .where(and(eq(attendance.lessonId, lessonId), eq(attendance.studentId, studentId)));
    // Xabar dars kunidan keyin ketsa (kech belgilangan BR-30, sokin soat) — «bugun» emas, sana.
    if (!row) return null;
    const when = absenceDayLabel(row.date, this.clock.today());
    return { ...row, past: row.date < this.clock.today(), when };
  }

  /** Ketgan (yoki navbatdagi) "kelmadi/kechikdi" xabarlari: ota-onaga va o'quvchining o'ziga. */
  private sentNotices({ lessonId, studentId }: AttendanceNoticeJobData) {
    return this.db
      .select({
        userId: notifications.userId,
        type: notifications.type,
        payload: notifications.payload,
      })
      .from(notifications)
      .where(
        and(
          like(notifications.dedupeKey, `att:${lessonId}:${studentId}:%`),
          inArray(notifications.status, ['sent', 'queued']),
        ),
      );
  }

  async hasSentNotice(data: AttendanceNoticeJobData): Promise<boolean> {
    return (await this.sentNotices(data)).length > 0;
  }

  /**
   * BR-31: xato xabar tuzatiladi — davomatning hozirgi holati bo'yicha: "keldi" yoki ("kelmadi"
   * ketgan bo'lsa) "kechikib keldi". Bir dars uchun har kishiga bitta tuzatish: qayta
   * o'zgartirilsa ham takrorlanmaydi (`dedupeKey`).
   */
  private async correct(data: AttendanceNoticeJobData): Promise<void> {
    const { lessonId, studentId } = data;
    const current = await this.currentMark(data);
    if (!current || (current.status !== 'present' && current.status !== 'late')) return;
    const late = current.status === 'late';
    for (const sent of await this.sentNotices(data)) {
      if (late && sent.type !== 'attendance_absent') continue;
      await this.notifications.notify({
        userId: sent.userId,
        type: 'attendance_correction',
        audience: sent.payload['self'] === true ? 'student' : 'guardian',
        payload: {
          studentName: current.studentName,
          groupName: current.groupName,
          date: current.date,
          past: current.past,
          when: current.when,
          ...(sent.payload['self'] === true ? { self: true } : {}),
          ...(late ? { lateMinutes: current.lateMinutes } : {}),
        },
        dedupeKey: `att:corr:${lessonId}:${studentId}:${sent.userId}`,
        branchId: current.branchId,
      });
    }
  }

  private async notifyLate(
    { lessonId, studentId }: AttendanceNoticeJobData,
    current: NonNullable<Awaited<ReturnType<AttendanceNoticeProcessor['currentMark']>>>,
  ): Promise<void> {
    const parents = await this.db
      .select({ userId: guardians.userId })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      // «Xabar oladi» (T-191): o'chirilgan ota-onaga bormaydi — to'lov xabari bilan bir xil qoida.
      .where(and(eq(studentGuardians.studentId, studentId), eq(studentGuardians.notify, true)));
    const comment = await this.guardianComment(lessonId, studentId);
    for (const { userId } of parents) {
      if (!userId) continue;
      await this.notifications.notify({
        userId,
        type: 'attendance_late',
        audience: 'guardian',
        payload: {
          studentId,
          studentName: current.studentName,
          groupName: current.groupName,
          date: current.date,
          past: current.past,
          when: current.when,
          minutes: current.lateMinutes,
          ...(comment ? { comment } : {}),
        },
        // «Kelmadi» kaliti alohida: keyin «kelmadi»ga oʻzgarsa u ham yetib borsin (T-544).
        dedupeKey: `att:${lessonId}:${studentId}:${userId}:late`,
        branchId: current.branchId,
      });
    }
  }

  /** Shu dars uchun ota-onaga ko'rinadigan oxirgi ustoz izohi (davomat bilan birga saqlanadi). */
  private async guardianComment(lessonId: string, studentId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ text: teacherComments.text })
      .from(teacherComments)
      .where(
        and(
          eq(teacherComments.lessonId, lessonId),
          eq(teacherComments.studentId, studentId),
          eq(teacherComments.visibility, 'guardian'),
        ),
      )
      .orderBy(desc(teacherComments.createdAt))
      .limit(1);
    return row?.text ?? null;
  }
}
