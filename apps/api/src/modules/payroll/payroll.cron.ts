import { DEFAULT_BRANCH_ID } from '@lg/contracts';
import { addDays, type Clock } from '@lg/domain';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { PayrollService } from './payroll.service.js';

/**
 * BR-50: egasi «qancha bo'ldi»ni tugma bosmasdan ko'radi — qoralama har kecha yangilanadi (joriy
 * oy va hali tasdiqlanmagan o'tgan oy). Tasdiqlangan hisobga tegmaydi, qayta ishlashi xavfsiz.
 */
@Injectable()
export class PayrollCron implements OnModuleInit {
  constructor(
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(PayrollService) private readonly payroll: PayrollService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.cron.register({
      id: 'payroll.refresh-drafts',
      pattern: '30 3 * * *',
      run: () => this.refreshDrafts(),
    });
  }

  async refreshDrafts(): Promise<void> {
    const current = this.clock.today().slice(0, 7);
    const previous = addDays(`${current}-01`, -1).slice(0, 7);
    for (const period of [previous, current])
      await this.payroll.refreshDraft(DEFAULT_BRANCH_ID, period);
  }
}
