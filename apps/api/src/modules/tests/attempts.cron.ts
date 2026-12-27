import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { AttemptsService } from './attempts.service.js';
import { TestPublishService } from './test-publish.service.js';
import { TestSendingService } from './test-sending.service.js';

/**
 * Har daqiqa (hammasi idempotent): muddati o'tgan urinishlar yopiladi va baholanadi (T-273, BR-45), yopilgan test
 * natijasi e'lon qilinadi, vaqti kelgan rejalangan test haqida xabar ketadi (T-535).
 */
@Injectable()
export class AttemptsCron implements OnModuleInit {
  constructor(
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(AttemptsService) private readonly attempts: AttemptsService,
    @Inject(TestPublishService) private readonly results: TestPublishService,
    @Inject(TestSendingService) private readonly sending: TestSendingService,
  ) {}

  onModuleInit(): void {
    this.cron.register({
      id: 'tests.attempt-sweeper',
      pattern: '* * * * *',
      run: async () => {
        await this.attempts.sweep();
        await this.results.publishClosed();
      },
    });
    this.cron.register({
      id: 'tests.scheduled-open',
      pattern: '* * * * *',
      run: async () => {
        await this.sending.announceScheduled();
      },
    });
  }
}
