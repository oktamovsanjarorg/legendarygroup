import { Module } from '@nestjs/common';
import { AttendanceModule } from '../attendance/index.js';
import { BillingModule } from '../billing/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { OrgModule } from '../org/index.js';
import { StudentsModule } from '../students/index.js';
import { ApprovalSubjects } from './approval-subjects.service.js';
import { ApprovalNotifier } from './approval-notifier.js';
import { ApprovalExecutor } from './approval-executor.service.js';
import { ApprovalsController } from './approvals.controller.js';
import { ApprovalsRepository } from './approvals.repository.js';
import { ApprovalsService } from './approvals.service.js';

@Module({
  imports: [BillingModule, AttendanceModule, NotificationsModule, OrgModule, StudentsModule],
  controllers: [ApprovalsController],
  providers: [
    ApprovalsRepository,
    ApprovalsService,
    ApprovalExecutor,
    ApprovalNotifier,
    ApprovalSubjects,
  ],
  exports: [ApprovalsService, ApprovalsRepository],
})
export class ApprovalsModule {}
