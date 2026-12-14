import { Inject, Injectable, Logger, type OnModuleInit, Optional } from '@nestjs/common';
import type { EventPayloads } from '@lg/contracts';
import { type Database, groups, lessons, notifications, students } from '@lg/db';
import { and, eq, inArray, like } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { QUEUES, QueueService } from '../../common/queue/queue.service.js';
import { EventHandlers } from '../outbox/index.js';
import { NotificationsService } from '../notifications/index.js';
import { SettingsService } from '../settings/index.js';

@Injectable()
export class AttendanceNoticeService implements OnModuleInit {
  private readonly logger = new Logger(AttendanceNoticeService.name);

  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(QueueService) private readonly queues: QueueService,
    @Inject(EventHandlers) private readonly eventHandlers: EventHandlers,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Optional() @Inject(SettingsService) private readonly settings?: SettingsService,
  ) {}

  onModuleInit(): void {
    this.eventHandlers.on('AttendanceMarked', 'attendance.notice-scheduler', async (event) => {
      await this.handleAttendanceMarked(event.payload);
    });
  }

  async handleAttendanceMarked(payload: EventPayloads['AttendanceMarked']): Promise<void> {
    // "Kelmadi" → "kechikdi": ota-onaga "kelmadi" ketgan bo'lsa tuzatish (necha daqiqa kechikkani
    // bilan). Ketmagan bo'lsa (oyna ichida) navbatdagi xabar processor'da "kechikdi" bo'lib ketadi.
    if (payload.status === 'late' && payload.previousStatus === 'absent') {
      const corrected = await this.handlePossibleCorrection(
        payload.lessonId,
        payload.studentId,
        payload.lateMinutes ?? 0,
      );
      if (!corrected) await this.scheduleNotice(payload.lessonId, payload.studentId);
      return;
    }

    // Kech qolish chegarasi (BR-10, sozlamada) oyna o'tgach processor'da tekshiriladi.
    if (payload.status === 'absent' || payload.status === 'late') {
      await this.scheduleNotice(payload.lessonId, payload.studentId);
      return;
    }

    if (
      payload.status === 'present' &&
      (payload.previousStatus === 'absent' || payload.previousStatus === 'late')
    ) {
      await this.handlePossibleCorrection(payload.lessonId, payload.studentId);
    }
  }

  /** BR-31: 3 daqiqalik tuzatish oynasi bilan delayed job rejalashtirish. */
  async scheduleNotice(lessonId: string, studentId: string, customDelayMs?: number): Promise<void> {
    let delayMs = customDelayMs;
    if (delayMs === undefined) {
      const windowMinutes = await this.resolveNoticeWindowMinutes();
      delayMs = windowMinutes * 60 * 1000;
    }

    const queue = this.queues.queue(QUEUES.attendanceNotice);
    await queue.add(
      'send-absence-notice',
      { lessonId, studentId },
      {
        delay: delayMs,
        jobId: `att-notice:${lessonId}:${studentId}`,
        removeOnComplete: 100,
      },
    );
  }

  /**
   * BR-31: Oynadan keyingi tuzatishda xato tuzatilsa tuzatish xabari
   * ("Uzr, xatolik: farzandingiz darsda"). `lateMinutes` berilsa — "kelmadi" xabari "kechikib keldi"ga
   * tuzatiladi (faqat "kelmadi" ketgan bo'lsa). Tuzatish yuborilgan bo'lsa true.
   */
  async handlePossibleCorrection(
    lessonId: string,
    studentId: string,
    lateMinutes?: number,
  ): Promise<boolean> {
    const late = lateMinutes !== undefined;
    const sentNotifs = await this.db
      .select({ userId: notifications.userId })
      .from(notifications)
      .where(
        and(
          like(notifications.dedupeKey, `att:${lessonId}:${studentId}:%`),
          inArray(notifications.status, ['sent', 'queued']),
          late ? eq(notifications.type, 'attendance_absent') : undefined,
        ),
      );

    // Bo'sh: oyna ichida tuzatilgan — ota-onaga hali xabar ketmagan.
    const info = sentNotifs.length ? await this.getStudentLessonInfo(lessonId, studentId) : null;
    if (!info) return false;

    for (const notif of sentNotifs) {
      await this.notifications.notify({
        userId: notif.userId,
        type: 'attendance_correction',
        payload: {
          studentName: info.studentName,
          groupName: info.groupName,
          date: info.date,
          ...(late ? { lateMinutes } : {}),
        },
        dedupeKey: `att:${late ? 'corr-late' : 'corr'}:${lessonId}:${studentId}:${notif.userId}`,
        branchId: info.branchId,
      });
    }
    return true;
  }

  private async resolveNoticeWindowMinutes(): Promise<number> {
    try {
      if (this.settings) {
        const sys = await this.settings.getSettings();
        return sys.absenceNoticeWindowMinutes ?? 3;
      }
    } catch {
      // Standart qiymatga qaytamiz
    }
    return 3;
  }

  private async getStudentLessonInfo(lessonId: string, studentId: string) {
    const [row] = await this.db
      .select({
        studentName: students.fullName,
        groupName: groups.name,
        date: lessons.date,
        branchId: groups.branchId,
      })
      .from(lessons)
      .innerJoin(groups, eq(groups.id, lessons.groupId))
      .innerJoin(students, eq(students.id, studentId))
      .where(eq(lessons.id, lessonId));
    return row ?? null;
  }
}
