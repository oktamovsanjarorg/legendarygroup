import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { AnnouncementsService } from './announcements.service.js';

/** Rejalashtirilgan e'lonlar (T-523): vaqti kelganini har daqiqada yuborishga qo'yadi. */
@Injectable()
export class AnnouncementsCron implements OnModuleInit {
  constructor(
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(AnnouncementsService) private readonly service: AnnouncementsService,
  ) {}

  onModuleInit(): void {
    this.cron.register({
      id: 'announcements.dispatch-due',
      pattern: '* * * * *',
      run: async () => void (await this.service.dispatchDue()),
    });
  }
}
