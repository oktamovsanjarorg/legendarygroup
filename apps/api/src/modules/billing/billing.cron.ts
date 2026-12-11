import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { type Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { isSlot, SLOT_PATTERN } from '../../common/scheduler/time-slot.js';
import { SettingsService } from '../settings/index.js';
import { BillingGeneratorService } from './billing-generator.service.js';
import { DebtRemindersService } from './debt-reminders.service.js';

@Injectable()
export class BillingCron implements OnModuleInit {
  private readonly logger = new Logger(BillingCron.name);

  constructor(
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(BillingGeneratorService) private readonly generator: BillingGeneratorService,
    @Inject(DebtRemindersService) private readonly reminders: DebtRemindersService,
    @Inject(SettingsService) private readonly settings: SettingsService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.cron.register({
      id: 'billing.invoices-generate',
      // BR-2: 1-sana 00:05, so'ng shu kuni har soat. Worker 00:05 da o'chiq bo'lsa BullMQ vazifani
      // keyingi oyga suradi — butun oy hisobsiz qolardi. Takror xavfsiz: hisobi bori o'tkaziladi.
      pattern: '5 * 1 * *',
      run: async () => {
        const today = this.clock.today(); // 'YYYY-MM-DD'
        const period = today.slice(0, 7); // 'YYYY-MM'
        this.logger.log(`Oylik invoice avto-generatsiyasi boshlandi: ${period}`);
        await this.generator.generateMonthlyInvoices(period);
        this.logger.log(`Oylik invoice avto-generatsiyasi yakunlandi: ${period}`);
      },
    });

    this.cron.register({
      id: 'billing.debtor-reminders',
      pattern: SLOT_PATTERN, // Sozlangan vaqtda, kuniga bir marta (BR-21, Q-107)
      run: async () => {
        const { notificationTimes } = await this.settings.getSettings();
        if (!isSlot(this.clock, notificationTimes.morningReminderTime)) return;
        this.logger.log('BR-21 Eslatmalar yuborish boshlandi');
        await this.reminders.processScheduledReminders();
        this.logger.log('BR-21 Eslatmalar yuborish yakunlandi');
      },
    });
  }
}
