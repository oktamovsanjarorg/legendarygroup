import { Inject, Injectable, Logger, type OnModuleInit, Optional } from '@nestjs/common';
import type { EventPayloads } from '@lg/contracts';
import { type Database, lessons } from '@lg/db';
import { afterQuietHours, type Clock, formatDateToYmd } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { QUEUES, QueueService, RETRY } from '../../common/queue/queue.service.js';
import { EventHandlers } from '../outbox/index.js';
import { SettingsService } from '../settings/index.js';
import {
  type AttendanceNoticeJobData,
  AttendanceNoticeProcessor,
} from './attendance-notice.processor.js';

/** Izoh davomat xabaridan keyinroq: «kelmadi/kechikdi» uni olib ketgan boʻlsa takrorlanmaydi. */
const COMMENT_MARGIN_MS = 30_000;

@Injectable()
export class AttendanceNoticeService implements OnModuleInit {
  private readonly logger = new Logger(AttendanceNoticeService.name);

  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(QueueService) private readonly queues: QueueService,
    @Inject(EventHandlers) private readonly eventHandlers: EventHandlers,
    @Inject(AttendanceNoticeProcessor) private readonly processor: AttendanceNoticeProcessor,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Optional() @Inject(SettingsService) private readonly settings?: SettingsService,
  ) {}

  onModuleInit(): void {
    this.eventHandlers.on('AttendanceMarked', 'attendance.notice-scheduler', async (event) => {
      await this.handleAttendanceMarked(event.payload);
    });
    this.eventHandlers.on('TeacherCommentAdded', 'attendance.comment-notice', async (event) => {
      await this.scheduleComment(event.payload.commentId);
    });
  }

  async handleAttendanceMarked(payload: EventPayloads['AttendanceMarked']): Promise<void> {
    const { lessonId, studentId, status, previousStatus: before } = payload;
    const past = await this.isPastEdit(lessonId, payload.markedAt);
    // O'tgan kun saqlanganda butun ro'yxat keladi — o'zgarmaganlarga xabar rejalashtirilmaydi.
    // «Kelmadi» qayta saqlandi (o'zgarmadi) — xabari allaqachon rejalashtirilgan (BR-31a).
    if (status === before && (past || status === 'absent')) return;

    // "Kelmadi" → "kechikdi": ota-onaga "kelmadi" ketgan bo'lsa tuzatish (necha daqiqa kechikkani
    // bilan). Ketmagan bo'lsa (oyna ichida) navbatdagi xabar processor'da "kechikdi" bo'lib ketadi.
    const corrected =
      (status === 'late' && before === 'absent') ||
      (status === 'present' && (before === 'absent' || before === 'late'));
    if (corrected && (await this.correct(lessonId, studentId))) return;

    // Kech qolish chegarasi (BR-10, sozlamada) oyna o'tgach processor'da tekshiriladi.
    if (status === 'absent' || status === 'late') await this.scheduleNotice(lessonId, studentId);
  }

  /** Dars kunidan keyin belgilangan yoki tuzatilgan (BR-30). */
  private async isPastEdit(lessonId: string, markedAt: string): Promise<boolean> {
    const [lesson] = await this.db
      .select({ date: lessons.date })
      .from(lessons)
      .where(eq(lessons.id, lessonId));
    return lesson !== undefined && lesson.date < formatDateToYmd(new Date(markedAt));
  }

  /**
   * BR-31: 3 daqiqalik tuzatish oynasi bilan delayed job; sokin soatga (22:00–08:00) tushsa —
   * ertalab 08:00 (BR-31a). Tugagan job saqlanmaydi: aks holda shu `jobId` bilan keyingi
   * tuzatish jimgina tushib qolardi; takror xabarni `dedupeKey` to'sadi.
   */
  async scheduleNotice(lessonId: string, studentId: string): Promise<void> {
    const windowMs = (await this.resolveNoticeWindowMinutes()) * 60 * 1000;
    await this.enqueue({ lessonId, studentId }, windowMs + this.quietDelay(windowMs));
  }

  /** BR-31b: ustoz izohi — davomat xabari bilan bir xil oyna va sokin soat. */
  async scheduleComment(commentId: string): Promise<void> {
    const windowMs = (await this.resolveNoticeWindowMinutes()) * 60 * 1000;
    await this.queues.queue(QUEUES.attendanceNotice).add(
      'send-comment',
      { commentId },
      {
        ...RETRY,
        delay: windowMs + this.quietDelay(windowMs) + COMMENT_MARGIN_MS,
        jobId: `att-comment-${commentId}`,
        removeOnComplete: true,
        removeOnFail: true,
      },
    );
  }

  /**
   * BR-31: oynadan keyingi tuzatish ("Uzr, xatolik…") — kunduzi darhol, sokin soatda —
   * ertalab, o'sha paytdagi davomat bo'yicha. `false` — xato xabar hali hech kimga ketmagan.
   */
  private async correct(lessonId: string, studentId: string): Promise<boolean> {
    const job = { lessonId, studentId, correction: true };
    if (!(await this.processor.hasSentNotice(job))) return false;
    const night = this.quietDelay();
    if (night > 0) await this.enqueue(job, night);
    else await this.processor.process(job);
    return true;
  }

  /** `inMs` dan keyingi vaqt sokin soatga tushsa — 08:00 gacha yana qancha kutish. */
  private quietDelay(inMs = 0): number {
    const at = this.clock.nowMs() + inMs;
    return afterQuietHours(new Date(at)).getTime() - at;
  }

  private async enqueue(data: AttendanceNoticeJobData, delay: number): Promise<void> {
    const kind = data.correction ? 'att-corr' : 'att-notice';
    await this.queues
      .queue(QUEUES.attendanceNotice)
      .add(data.correction ? 'send-correction' : 'send-absence-notice', data, {
        ...RETRY,
        delay,
        jobId: `${kind}:${data.lessonId}:${data.studentId}`,
        removeOnComplete: true,
        removeOnFail: true,
      });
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
}
