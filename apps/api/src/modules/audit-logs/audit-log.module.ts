import { Module } from '@nestjs/common';
import { AuditLogController } from './audit-log.controller.js';
import { AuditLogRepository } from './audit-log.repository.js';
import { AuditLogService } from './audit-log.service.js';
import { NotificationsModule } from '../notifications/index.js';
import { SuspiciousAlertCron } from './suspicious-alert.cron.js';

@Module({
  imports: [NotificationsModule],
  controllers: [AuditLogController],
  providers: [AuditLogRepository, AuditLogService, SuspiciousAlertCron],
  exports: [AuditLogService, AuditLogRepository],
})
export class AuditLogModule {}
