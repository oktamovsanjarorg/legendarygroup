import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { DEFAULT_SYSTEM_SETTINGS, PenaltyConfigSchema } from '@lg/contracts';
import { type Clock, isNoticeFresh, shouldNotifyAbsenceOrLate } from '@lg/domain';
import {
  attendance,
  type Database,
  groups,
  guardians,
  lessons,
  studentGuardians,
  students,
  teacherComments,
} from '@lg/db';
import { and, desc, eq } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { NotificationsService } from '../notifications/index.js';
import { SettingsService } from '../settings/index.js';
import { AbsenceAskService } from './absence-ask.service.js';

export interface AttendanceNoticeJobData {
  lessonId: string;
  studentId: string;
}

@Injectable()
export class AttendanceNoticeProcessor {
  private readonly logger = new Logger(AttendanceNoticeProcessor.name);

  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(AbsenceAskService) private readonly asks: AbsenceAskService,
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
  async process(data: AttendanceNoticeJobData): Promise<void> {
    const { lessonId, studentId } = data;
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
    return row ?? null;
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
        payload: {
          studentId,
          studentName: current.studentName,
          groupName: current.groupName,
          date: current.date,
          minutes: current.lateMinutes ?? 15,
          ...(comment ? { comment } : {}),
        },
        dedupeKey: `att:${lessonId}:${studentId}:${userId}`,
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
