import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { DEFAULT_SYSTEM_SETTINGS, PenaltyConfigSchema } from '@lg/contracts';
import { formatDateToYmd, shouldNotifyAbsenceOrLate } from '@lg/domain';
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
import { and, desc, eq, inArray, like } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { NotificationsService } from '../notifications/index.js';
import { SettingsService } from '../settings/index.js';

export interface AttendanceNoticeJobData {
  lessonId: string;
  studentId: string;
  /** Tuzatish xabari (tunda yozilgani ertalab ketadi); bo'lmasa — "kelmadi/kechikdi". */
  correction?: boolean;
}

@Injectable()
export class AttendanceNoticeProcessor {
  private readonly logger = new Logger(AttendanceNoticeProcessor.name);

  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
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

  private async currentMark(lessonId: string, studentId: string) {
    const [row] = await this.db
      .select({
        status: attendance.status,
        lateMinutes: attendance.lateMinutes,
        markedAt: attendance.markedAt,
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
    // Dars kunidan keyin yozilgan (BR-30) — xabarda «bugun» emas, sana chiqadi.
    return row ? { ...row, past: row.date < formatDateToYmd(row.markedAt) } : null;
  }

  /** Ota-onaga ketgan (yoki navbatdagi) "kelmadi/kechikdi" xabarlari. */
  private sentNotices(lessonId: string, studentId: string) {
    return this.db
      .select({ userId: notifications.userId, type: notifications.type })
      .from(notifications)
      .where(
        and(
          like(notifications.dedupeKey, `att:${lessonId}:${studentId}:%`),
          inArray(notifications.status, ['sent', 'queued']),
        ),
      );
  }

  async hasSentNotice(lessonId: string, studentId: string): Promise<boolean> {
    return (await this.sentNotices(lessonId, studentId)).length > 0;
  }

  /**
   * BR-31: xato xabar tuzatiladi — davomatning hozirgi holati bo'yicha: "keldi" yoki ("kelmadi"
   * ketgan bo'lsa) "kechikib keldi". Bir dars uchun ota-onaga bitta tuzatish: qayta o'zgartirilsa
   * ham takrorlanmaydi (`dedupeKey`).
   */
  private async correct(lessonId: string, studentId: string): Promise<void> {
    const current = await this.currentMark(lessonId, studentId);
    if (!current || (current.status !== 'present' && current.status !== 'late')) return;
    const late = current.status === 'late';
    for (const sent of await this.sentNotices(lessonId, studentId)) {
      if (late && sent.type !== 'attendance_absent') continue;
      await this.notifications.notify({
        userId: sent.userId,
        type: 'attendance_correction',
        payload: {
          studentName: current.studentName,
          groupName: current.groupName,
          date: current.date,
          past: current.past,
          ...(late ? { lateMinutes: current.lateMinutes ?? 0 } : {}),
        },
        dedupeKey: `att:corr:${lessonId}:${studentId}:${sent.userId}`,
        branchId: current.branchId,
      });
    }
  }

  /**
   * BR-31 3 daqiqalik tuzatish oynasi o'tgach, davomat holatini tekshirib
   * ota-onaga xabar yuboradi (yoki agar oyna ichida tuzatilgan bo'lsa o'tkazib yuboradi).
   */
  async process(data: AttendanceNoticeJobData): Promise<void> {
    const { lessonId, studentId } = data;
    if (data.correction) return this.correct(lessonId, studentId);
    const current = await this.currentMark(lessonId, studentId);

    if (!current) {
      this.logger.warn({ lessonId, studentId }, 'Davomat yozuvi topilmadi');
      return;
    }

    const isAbsent = current.status === 'absent';
    const threshold = await this.lateThreshold(current.penaltyConfig);
    const isLateEligible = !isAbsent && shouldNotifyAbsenceOrLate(current, threshold);

    // BR-31: Agar 3 daqiqalik oyna ichida o'quvchi "keldi"ga o'zgargan bo'lsa — xabar bekor!
    if (!isAbsent && !isLateEligible) {
      this.logger.log(
        { lessonId, studentId, status: current.status },
        'Davomat oyna ichida tuzatilgan, xabar bekor qilindi',
      );
      return;
    }

    // O'quvchining ota-onalarini topamiz
    const parentRows = await this.db
      .select({ guardianUserId: guardians.userId })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      // «Xabar oladi» (T-191): o'chirilgan ota-onaga bormaydi — to'lov xabari bilan bir xil qoida.
      .where(and(eq(studentGuardians.studentId, studentId), eq(studentGuardians.notify, true)));

    const validParentUserIds = parentRows
      .map((r) => r.guardianUserId)
      .filter((id): id is string => Boolean(id));

    if (validParentUserIds.length === 0) return;

    const notifType = isAbsent ? 'attendance_absent' : 'attendance_late';
    const comment = await this.guardianComment(lessonId, studentId);

    for (const guardianUserId of validParentUserIds) {
      await this.notifications.notify({
        userId: guardianUserId,
        type: notifType,
        payload: {
          studentId,
          studentName: current.studentName,
          groupName: current.groupName,
          date: current.date,
          past: current.past,
          minutes: current.lateMinutes ?? 15,
          ...(comment ? { comment } : {}),
        },
        dedupeKey: `att:${lessonId}:${studentId}:${guardianUserId}`,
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
