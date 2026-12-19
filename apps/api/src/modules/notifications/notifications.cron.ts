import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import type { Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { NotificationsRepository } from './notifications.repository.js';

/** B-03: shu muddatdan oshgan `queued` xabar qotgan hisoblanadi (navbat odatda soniyalarda bo'shaydi). */
export const STALE_AFTER_MS = 60 * 60 * 1000;

/** B-03: navbatga tushmay yoki yo'qolib `queued` qolgan xabarlarni topadi va `failed` qiladi. */
@Injectable()
export class NotificationsCron implements OnModuleInit {
  private readonly logger = new Logger(NotificationsCron.name);

  constructor(
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(NotificationsRepository) private readonly repo: NotificationsRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.cron.register({
      id: 'notifications.fail-stale-queued',
      pattern: '*/15 * * * *',
      run: async () => {
        await this.sweep();
      },
    });
  }

  async sweep(): Promise<number> {
    const cutoff = new Date(this.clock.now().getTime() - STALE_AFTER_MS);
    const n = await this.repo.failStaleQueued(cutoff);
    if (n > 0) this.logger.warn({ count: n }, 'Navbatda qotgan xabarlar `failed` qilindi (B-03)');
    return n;
  }
}
