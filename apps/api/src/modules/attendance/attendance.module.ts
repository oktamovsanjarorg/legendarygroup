import { AttendanceGridController } from './attendance-grid.controller.js';
import { AttendanceGridService } from './attendance-grid.service.js';
import { Module } from '@nestjs/common';
import { AuditModule } from '../../common/audit/audit.module.js';
import { ClockModule } from '../../common/clock/clock.module.js';
import { DbModule } from '../../common/db/db.module.js';
import { QueueModule } from '../../common/queue/queue.module.js';
import { NotificationsModule } from '../notifications/index.js';
import { OrgModule } from '../org/index.js';
import { OutboxModule } from '../outbox/index.js';
import { SettingsModule } from '../settings/index.js';
import { StudentsModule } from '../students/index.js';
import { TelegramModule } from '../telegram/index.js';
import { AbsenceNoticesController } from './absence-notices.controller.js';
import { AbsenceNoticesRepository } from './absence-notices.repository.js';
import { AbsenceNoticesService } from './absence-notices.service.js';
import { AbsentStudentsService } from './absent-students.service.js';
import { AbsenceAskService } from './absence-ask.service.js';
import { AbsencePeopleRepository } from './absence-people.repository.js';
import { AbsenceReasonsRepository } from './absence-reasons.repository.js';
import { InternalAbsenceController } from './internal-absence.controller.js';
import { AttendanceController } from './attendance.controller.js';
import { AttendanceNoticeProcessor } from './attendance-notice.processor.js';
import { AttendanceNoticeService } from './attendance-notice.service.js';
import { AttendanceCron } from './attendance.cron.js';
import { AttendanceRepository } from './attendance.repository.js';
import { DayAttendanceController } from './day-attendance.controller.js';
import { DayAttendanceService } from './day-attendance.service.js';
import { GroupDaysService } from './group-days.service.js';
import { UnmarkedLessonsService } from './unmarked-lessons.service.js';
import { AttendanceMonthService } from './attendance-month.service.js';
import { CommentNoticeService } from './comment-notice.service.js';
import { AttendanceService } from './attendance.service.js';

@Module({
  imports: [
    DbModule,
    AuditModule,
    ClockModule,
    QueueModule,
    OrgModule,
    StudentsModule,
    TelegramModule,
    OutboxModule,
    NotificationsModule,
    SettingsModule,
  ],
  controllers: [
    AttendanceGridController,
    DayAttendanceController,
    AttendanceController,
    AbsenceNoticesController,
    InternalAbsenceController,
  ],
  providers: [
    AttendanceRepository,
    AttendanceService,
    UnmarkedLessonsService,
    AttendanceMonthService,
    AttendanceGridService,
    GroupDaysService,
    DayAttendanceService,
    AttendanceNoticeService,
    AttendanceNoticeProcessor,
    CommentNoticeService,
    AbsenceNoticesRepository,
    AbsenceNoticesService,
    AbsencePeopleRepository,
    AbsenceReasonsRepository,
    AbsenceAskService,
    AttendanceCron,
    AbsentStudentsService,
  ],
  exports: [
    AttendanceService,
    AttendanceRepository,
    AttendanceNoticeService,
    AttendanceNoticeProcessor,
    AbsenceNoticesService,
    AbsentStudentsService,
  ],
})
export class AttendanceModule {}
