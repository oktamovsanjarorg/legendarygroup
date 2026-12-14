import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { AttemptsService } from './attempts.service.js';

/** T-273 (BR-45): har daqiqa muddati o'tgan ochiq urinishlar yopiladi va baholanadi (idempotent). */
@Injectable()
export class AttemptsCron implements OnModuleInit {
  constructor(
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(AttemptsService) private readonly attempts: AttemptsService,
  ) {}

  onModuleInit(): void {
    this.cron.register({
      id: 'tests.attempt-sweeper',
      pattern: '* * * * *',
      run: async () => {
        await this.attempts.sweep();
      },
    });
  }
}
