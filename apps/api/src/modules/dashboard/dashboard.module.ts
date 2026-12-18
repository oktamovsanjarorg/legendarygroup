import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/index.js';
import { ReportsModule } from '../reports/index.js';
import { SettingsModule } from '../settings/index.js';
import { DashboardStatsService } from './dashboard-stats.service.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardCron } from './dashboard.cron.js';
import { DashboardRepository } from './dashboard.repository.js';
import { DashboardService } from './dashboard.service.js';

@Module({
  imports: [NotificationsModule, SettingsModule, ReportsModule],
  controllers: [DashboardController],
  providers: [DashboardRepository, DashboardService, DashboardStatsService, DashboardCron],
  exports: [DashboardService, DashboardRepository, DashboardCron],
})
export class DashboardModule {}
