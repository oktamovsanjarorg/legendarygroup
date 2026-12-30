import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { Clock } from '@lg/domain';
import { botMessages } from '@lg/i18n';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { NotificationsService } from '../notifications/index.js';
import { EventHandlers } from '../outbox/index.js';
import { SubmissionChecksRepository } from './submission-checks.repository.js';

const OVERDUE_MS = 24 * 3_600_000;

/** BR-13: yangi chek → tekshiruvchi xodimlarga (MS-02 «bot orqali xabar beramiz» va'dasi). */
@Injectable()
export class SubmissionStaffNotifier implements OnModuleInit {
  constructor(
    @Inject(EventHandlers) private readonly events: EventHandlers,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(SubmissionChecksRepository) private readonly checks: SubmissionChecksRepository,
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.events.on('PaymentSubmissionCreated', 'billing.submission-staff', async ({ payload }) => {
      await this.notifications.notifyStaff({
        title: botMessages.staffTask.submissionTitle,
        body: botMessages.staffTask.submissionBody,
        dedupeKey: `submission-${payload.submissionId}`,
        appLink: 'pay_q',
      });
    });
    this.cron.register({
      id: 'billing.submission-overdue',
      pattern: '15 9-20 * * *', // kunduzi har soat; har chek uchun bitta eslatma (dedupe)
      run: () => this.remindOverdue(),
    });
  }

  /** BR-13: 24 soat ichida ko'rilmagan chek — Director'ga eslatma. */
  async remindOverdue(): Promise<void> {
    const before = new Date(this.clock.now().getTime() - OVERDUE_MS);
    for (const id of await this.checks.pendingBefore(before))
      await this.notifications.notifyStaff({
        title: botMessages.staffTask.submissionOverdueTitle,
        body: botMessages.staffTask.submissionOverdueBody,
        dedupeKey: `submission-overdue-${id}`,
        appLink: 'pay_q',
        roles: ['director'],
      });
  }
}
