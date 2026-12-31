import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/index.js';
import { OrgModule } from '../org/index.js';
import { StudentsModule } from '../students/index.js';
import { AuditLogController } from './audit-log.controller.js';
import { AuditLogRepository } from './audit-log.repository.js';
import { AuditLogService } from './audit-log.service.js';
import { AuditSubjects } from './audit-subjects.service.js';

@Module({
  imports: [BillingModule, OrgModule, StudentsModule],
  controllers: [AuditLogController],
  providers: [AuditLogRepository, AuditLogService, AuditSubjects],
  exports: [AuditLogService, AuditLogRepository],
})
export class AuditLogModule {}
