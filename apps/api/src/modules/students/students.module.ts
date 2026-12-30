import { BotBlocksModule } from '../bot-blocks/index.js';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/index.js';
import { FilesModule } from '../files/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { OrgModule } from '../org/index.js';
import { EnrollmentsController } from './enrollments.controller.js';
import { EnrollmentsQueryService } from './enrollments-query.service.js';
import { EnrollmentDatesService } from './enrollment-dates.service.js';
import { EnrollmentsService } from './enrollments.service.js';
import { FreezesService } from './freezes.service.js';
import { LeadConvertService } from './leads/lead-convert.service.js';
import { LeadsQueryService } from './leads/leads-query.service.js';
import {
  GuardianInvitesController,
  InternalGuardianInvitesController,
} from './guardian-invites.controller.js';
import { GuardianCoverageController } from './guardian-coverage.controller.js';
import { GuardianCoverageService } from './guardian-coverage.service.js';
import { GuardianSheetService } from './guardian-sheet.service.js';
import { GuardianInvitesService } from './guardian-invites.service.js';
import { InviteSheetService } from './invites/invite-sheet.service.js';
import {
  InternalJoinInvitesController,
  JoinInvitesController,
} from './invites/join-invites.controller.js';
import { JoinInvitesService } from './invites/join-invites.service.js';
import { MiniAppJoinController } from './join/miniapp-join.controller.js';
import { FamilyFixService } from './join/family-fix.service.js';
import { FamilyPhoneService } from './join/family-phone.service.js';
import { JoinBotService } from './join/join-bot.service.js';
import { InternalJoinController, JoinRequestsController } from './join/join.controller.js';
import { JoinNoticesService } from './join/join-notices.service.js';
import { JoinQueryService } from './join/join-query.service.js';
import { JoinRequestsService } from './join/join-requests.service.js';
import { GuardianLinkRequestsController } from './guardian-link-requests.controller.js';
import { GroupFinishedHandler } from './group-finished.handler.js';
import { GuardianLinkNotifier } from './guardian-link-notifier.js';
import { GuardianLinkRequestsService } from './guardian-link-requests.service.js';
import { LeadNotifier } from './leads/lead-notifier.js';
import { LeadsController } from './leads/leads.controller.js';
import { LeadsService } from './leads/leads.service.js';
import { PublicLeadsController } from './leads/public-leads.controller.js';
import { RosterController } from './roster.controller.js';
import { StudentGuardiansController } from './student-guardians.controller.js';
import { StudentGuardiansService } from './student-guardians.service.js';
import { StudentScopeService } from './student-scope.service.js';
import { StudentSubjectService } from './student-subject.service.js';
import { PeopleDirectoryService } from './people-directory.service.js';
import { PeopleRosterService } from './people-roster.service.js';
import { StudentsQueryService } from './students-query.service.js';
import { StaffViewService } from './staff-view.service.js';
import { StudentsController } from './students.controller.js';
import { StudentIntakeService } from './student-intake.service.js';
import { StudentsService } from './students.service.js';
import { StudentLeaveController } from './student-leave.controller.js';
import { StudentLeaveService } from './student-leave.service.js';
import { StudentPurgeService } from './student-purge.service.js';
import { GuardianNotificationSettingsController } from './notification-settings/child-notification-settings.controller.js';
import { GuardianNotificationSettingsService } from './notification-settings/child-notification-settings.service.js';
import { StudentTeacherCodesController } from './teacher-codes/student-teacher-codes.controller.js';
import { StudentTeacherCodesService } from './teacher-codes/student-teacher-codes.service.js';
import { TeacherCodeAssigner } from './teacher-codes/teacher-code-assigner.service.js';
import { TeacherCodeKeeper } from './teacher-codes/teacher-code-keeper.js';
import { TeacherCodesController } from './teacher-codes/teacher-codes.controller.js';
import { TeacherCodesService } from './teacher-codes/teacher-codes.service.js';

/**
 * O'quvchilar, ota-onalar (T-105) guruhga yozish (T-106) va lidlar (T-107). Scope va enrollment o'qish —
 * davomat/billing modullari uchun ochiq.
 */
@Module({
  imports: [AuthModule, FilesModule, OrgModule, NotificationsModule, BotBlocksModule],
  controllers: [
    // `students/guardian-coverage` — `students/:id`dan oldin
    GuardianCoverageController,
    StudentsController,
    StudentLeaveController,
    StudentGuardiansController,
    GuardianLinkRequestsController,
    GuardianInvitesController,
    InternalGuardianInvitesController,
    JoinInvitesController,
    InternalJoinInvitesController,
    JoinRequestsController,
    InternalJoinController,
    MiniAppJoinController,
    EnrollmentsController,
    RosterController,
    LeadsController,
    PublicLeadsController,
    TeacherCodesController,
    StudentTeacherCodesController,
    GuardianNotificationSettingsController,
  ],
  providers: [
    GuardianNotificationSettingsService,
    EnrollmentsService,
    EnrollmentDatesService,
    EnrollmentsQueryService,
    FreezesService,
    StudentsService,
    StaffViewService,
    StudentLeaveService,
    StudentPurgeService,
    StudentIntakeService,
    StudentsQueryService,
    StudentGuardiansService,
    GuardianLinkRequestsService,
    GuardianCoverageService,
    GuardianSheetService,
    GuardianInvitesService,
    JoinInvitesService,
    InviteSheetService,
    JoinNoticesService,
    JoinQueryService,
    JoinRequestsService,
    JoinBotService,
    FamilyPhoneService,
    FamilyFixService,
    GuardianLinkNotifier,
    GroupFinishedHandler,
    StudentScopeService,
    PeopleDirectoryService,
    PeopleRosterService,
    StudentSubjectService,
    LeadsQueryService,
    LeadNotifier,
    LeadsService,
    LeadConvertService,
    TeacherCodesService,
    TeacherCodeAssigner,
    TeacherCodeKeeper,
    StudentTeacherCodesService,
  ],
  exports: [
    StudentScopeService,
    PeopleDirectoryService,
    PeopleRosterService,
    StudentSubjectService,
    StudentsQueryService,
    EnrollmentsQueryService,
    EnrollmentsService,
    EnrollmentDatesService,
    StudentPurgeService,
    TeacherCodesService,
  ],
})
export class StudentsModule {}
