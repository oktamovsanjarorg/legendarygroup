import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  ABSENCE_REASON_KINDS,
  type BotAbsenceAnswerRequest,
  type BotAbsenceAnswerResult,
} from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { absenceDayLabel, absenceMessages } from '@lg/i18n';
import { AuditService, SYSTEM_ACTOR } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { type NotifyActions, NotificationsService } from '../notifications/index.js';
import { StaffDirectoryService } from '../rbac/index.js';
import { AbsencePeopleRepository, type AbsenceRecipient } from './absence-people.repository.js';
import { AbsenceReasonsRepository } from './absence-reasons.repository.js';

interface AskTarget {
  lessonId: string;
  studentId: string;
  /** Ustoz izohi (eski yozuvlarda boʻlishi mumkin) — faqat ota-onaga. */
  comment?: string | null;
}

/** Bitta qatorda uchta tugma: Kasal · Oilaviy sabab · Boshqa (`abr:` — bot `absence.ts`). */
const reasonButtons = (askId: string): NotifyActions => [
  ABSENCE_REASON_KINDS.map((kind) => ({
    text: absenceMessages.kinds[kind],
    data: `abr:${askId}:${kind[0]}`,
  })),
];

/** BR-31a: «Nega kelmadi?» — ota-ona va oʻquvchidan soʻrash, javobni saqlash, bir marta takrorlash. */
@Injectable()
export class AbsenceAskService {
  private readonly logger = new Logger(AbsenceAskService.name);

  constructor(
    @Inject(AbsenceReasonsRepository) private readonly repo: AbsenceReasonsRepository,
    @Inject(AbsencePeopleRepository) private readonly people: AbsencePeopleRepository,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(StaffDirectoryService) private readonly staff: StaffDirectoryService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /** Sozlamada «Darsga kelmadi» yoqilganlar (T-568): oʻchirilgan tomondan sabab ham soʻralmaydi. */
  private async recipientsOf(studentId: string): Promise<AbsenceRecipient[]> {
    const on = {
      student: await this.notifications.isAllowed('student', 'attendance_absent'),
      guardian: await this.notifications.isAllowed('guardian', 'attendance_absent'),
    };
    const all = await this.people.recipientsOf(studentId);
    return all.filter((r) => (r.self ? on.student : on.guardian));
  }

  /** Birinchi soʻrov (tuzatish oynasidan keyin). Botda hech kim boʻlmasa — soʻrov ochilmaydi. */
  async askFirst(target: AskTarget): Promise<void> {
    const recipients = await this.recipientsOf(target.studentId);
    const askId = recipients.some((r) => r.onTelegram)
      ? await this.repo.openAsk(target.lessonId, target.studentId)
      : null;
    await this.send(target, askId, recipients, 'first');
  }

  /**
   * Ertasi kuni kunduzi bir marta (cron). Bittasi javob bergan boʻlsa hech kimdan soʻralmaydi.
   * Dedupe kaliti tufayli oʻrtada uzilib qayta ishlasa ham har kishiga bitta xabar.
   */
  async reaskDue(): Promise<number> {
    const due = await this.repo.dueForReask();
    for (const ask of due) {
      const recipients = await this.recipientsOf(ask.studentId);
      await this.send(ask, ask.id, recipients, 'again');
      await this.repo.markReasked(ask.id);
    }
    return due.length;
  }

  private async send(
    target: AskTarget,
    askId: string | null,
    recipients: AbsenceRecipient[],
    mode: 'first' | 'again',
  ): Promise<void> {
    const info = await this.repo.lessonInfo(target.lessonId, target.studentId);
    if (!info) return;
    const { branchId, ...lesson } = info;
    const when = absenceDayLabel(info.date, this.clock.today());
    const prefix = mode === 'first' ? 'att' : 'att-again';
    for (const r of recipients) {
      // Telegram'siz oʻquvchiga va takrorda Telegram'siz ota-onaga yuboradigan joy yoʻq.
      if (!r.onTelegram && (r.self || mode === 'again')) continue;
      await this.notifications.notify({
        userId: r.userId,
        type: 'attendance_absent',
        audience: r.self ? 'student' : 'guardian',
        payload: {
          studentId: target.studentId,
          ...lesson,
          when,
          self: r.self,
          ...(target.comment && !r.self ? { comment: target.comment } : {}),
          ...(askId && r.onTelegram
            ? { ask: mode, actions: reasonButtons(askId), appButton: false }
            : {}),
        },
        dedupeKey: `${prefix}:${target.lessonId}:${target.studentId}:${r.userId}`,
        branchId,
      });
    }
  }

  /** Bot tugmasi/matni. Faqat shu oʻquvchining oʻzi yoki ota-onasi; begonaga — `gone`. */
  async answer(input: BotAbsenceAnswerRequest): Promise<BotAbsenceAnswerResult> {
    const user = await this.staff.byTelegram(input.telegramId);
    const ask = user ? await this.repo.findAsk(input.askId) : null;
    const saidBy = user && ask ? await this.people.relationOf(user.id, ask.studentId) : null;
    if (!user || !ask || !saidBy) {
      this.logger.warn({ askId: input.askId }, 'Kelmaslik sababi: soʻrov topilmadi yoki begona');
      return { status: 'gone' };
    }
    if (ask.status !== 'absent') return { status: 'closed' };
    await this.repo.transaction(async (tx) => {
      const text = input.kind === 'other' ? (input.text ?? null) : null;
      await this.repo.saveReason(
        { askId: input.askId, userId: user.id, saidBy, kind: input.kind, text },
        tx,
      );
      const actorRole = saidBy === 'student' ? 'student' : 'guardian';
      await this.audit.record(
        { ...SYSTEM_ACTOR, actorId: user.id, actorRole },
        {
          action: 'absence_reason.answer',
          entity: 'attendance',
          entityId: ask.lessonId,
          after: { studentId: ask.studentId, kind: input.kind, saidBy },
        },
        tx,
      );
    });
    return { status: 'saved' };
  }
}
