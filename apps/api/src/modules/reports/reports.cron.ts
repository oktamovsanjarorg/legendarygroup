import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { ParentDigestService } from './parent-digest.service.js';

@Injectable()
export class ReportsCron implements OnModuleInit {
  private readonly logger = new Logger(ReportsCron.name);

  constructor(
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(ParentDigestService) private readonly parentDigest: ParentDigestService,
  ) {}

  onModuleInit(): void {
    this.cron.register({
      id: 'reports.parent-digest-weekly',
      // FR-RPT-2, T-266: 19:00 — hisobot kuni bugun boʻlgan ota-onalarga (standart — yakshanba).
      // Server o'sha daqiqada o'chiq bo'lsa ham hisobot yo'qolmaydi: 21:00 gacha har soat qayta
      // tekshiriladi, borganiga ikkinchi marta ketmaydi (dedupe; T-638).
      pattern: '0 19-21 * * *',
      run: async () => {
        this.logger.log('Ota-onalarga haftalik hisobot yuborilmoqda...');
        const count = await this.parentDigest.dispatchWeeklyDue();
        this.logger.log(`Haftalik hisobot: ${count} ta ota-onaga yuborildi.`);
      },
    });

    this.cron.register({
      id: 'reports.parent-digest-monthly',
      // FR-RPT-3: oyning oxirgi kuni 18:00 da oylik batafsil hisobot; 21:00 gacha qayta tekshiruv (T-638)
      pattern: '0 18-21 28-31 * *',
      run: async () => {
        this.logger.log('Ota-onalarga oylik hisobot yuborilmoqda...');
        const count = await this.parentDigest.dispatchMonthEnd();
        this.logger.log(`Oylik hisobot: ${count} ta ota-onaga yuborildi.`);
      },
    });
  }
}
