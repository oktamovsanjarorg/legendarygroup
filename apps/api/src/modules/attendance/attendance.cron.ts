import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { AbsenceAskService } from './absence-ask.service.js';
import { UnmarkedLessonsService } from './unmarked-lessons.service.js';

@Injectable()
export class AttendanceCron implements OnModuleInit {
  private readonly logger = new Logger(AttendanceCron.name);

  constructor(
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(UnmarkedLessonsService) private readonly service: UnmarkedLessonsService,
    @Inject(AbsenceAskService) private readonly asks: AbsenceAskService,
  ) {}

  onModuleInit(): void {
    this.cron.register({
      id: 'attendance.unmarked-reminder',
      pattern: '*/10 * * * *',
      run: async () => {
        try {
          const res = await this.service.sendAttendanceReminders();
          if (res.teacherReminders > 0 || res.adminReminders > 0) {
            this.logger.log(
              `Davomat eslatmalari: ustozlarga ${res.teacherReminders}, adminlarga ${res.adminReminders}`,
            );
          }
        } catch (err) {
          this.logger.error('Davomat eslatmalarida xatolik:', err);
        }
      },
    });
    // BR-31a: ertasi kuni kunduzi bir marta. Har soat — uzilib qolsa keyingi soatda davom etadi.
    this.cron.register({
      id: 'attendance.absence-reask',
      pattern: '0 12-17 * * *',
      run: async () => {
        const count = await this.asks.reaskDue();
        if (count > 0) this.logger.log(`Kelmaslik sababi qayta soʻraldi: ${count} ta`);
      },
    });
  }
}
