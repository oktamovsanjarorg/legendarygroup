import { ReceiptSendController } from './receipt-send.controller.js';
import { FirstMonthQuoteService } from './first-month-quote.service.js';
import { Module } from '@nestjs/common';
import { AuditModule } from '../../common/audit/audit.module.js';
import { ClockModule } from '../../common/clock/clock.module.js';
import { DbModule } from '../../common/db/db.module.js';
import { SchedulerModule } from '../../common/scheduler/scheduler.module.js';
import { FilesModule } from '../files/index.js';
import { SettingsModule } from '../settings/index.js';
import { StudentsModule } from '../students/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { TelegramModule } from '../telegram/index.js';
import { BillingGeneratorService } from './billing-generator.service.js';
import { MonthCloseRepository } from './month-close.repository.js';
import { MonthCloseService } from './month-close.service.js';
import { BillingController } from './billing.controller.js';
import { ClosedMonthRepository } from './closed-month.repository.js';
import { ClosedMonthStornoService } from './closed-month-storno.service.js';
import { BillingCron } from './billing.cron.js';
import { BillingBalanceRepository } from './billing-balance.repository.js';
import { BillingRepository } from './billing.repository.js';
import { BillingService } from './billing.service.js';
import { FutureMonthsRepository } from './future-months.repository.js';
import { BulkRemindersService } from './bulk-reminders.service.js';
import { DebtCallsService } from './debt-calls.service.js';
import { DebtRemindersService } from './debt-reminders.service.js';
import { DebtorsController } from './debtors.controller.js';
import { DebtorsRepository } from './debtors.repository.js';
import { DebtorsService } from './debtors.service.js';
import { DiscountsRepository } from './discounts.repository.js';
import { DiscountsService } from './discounts.service.js';
import { PaymentPreviewController } from './payment-preview.controller.js';
import { CashDayService } from './cash-day.service.js';
import { DiscountListService } from './discount-list.service.js';
import { DiscountPreviewService } from './discount-preview.service.js';
import { EnrollmentPreviewController } from './enrollment-preview.controller.js';
import { EnrollmentPreviewService } from './enrollment-preview.service.js';
import { PaymentPreviewService } from './payment-preview.service.js';
import { UnpaidListService } from './unpaid-list.service.js';
import { PaymentHistoryService } from './payment-history.service.js';
import { PaymentViewService } from './payment-view.service.js';
import { PaymentSubjectService } from './payment-subject.service.js';
import { PaymentReceiptsService } from './payment-receipts.service.js';
import { PaymentsService } from './payments.service.js';
import { ReceiptPdfService } from './receipt-pdf.service.js';
import { StornoCashRepository } from './storno-cash.repository.js';
import { StornoCashService } from './storno-cash.service.js';
import { SubmissionsController } from './submissions.controller.js';
import { SubmissionStaffNotifier } from './submission-staff-notifier.js';
import { SubmissionChecksRepository } from './submission-checks.repository.js';
import { SubmissionsRepository } from './submissions.repository.js';
import { SubmissionsService } from './submissions.service.js';
import { StudentBillingSetupController } from './student-setup.controller.js';
import { StudentBillingSetupService } from './student-setup.service.js';
import { EnrollmentBillingService } from './enrollment-billing.service.js';
import { DateCorrectionController } from './date-correction.controller.js';
import { DateCorrectionRepository } from './date-correction.repository.js';
import { DateCorrectionService } from './date-correction.service.js';
import { DateRebillService } from './date-rebill.service.js';
import { EnrollmentRemoveController } from './enrollment-remove.controller.js';
import { EnrollmentArchive } from './enrollment.archive.js';
import { EnrollmentRemoveService } from './enrollment-remove.service.js';
import { StudentDeleteController } from './student-delete.controller.js';
import { DebtWriteOffController } from './debt-write-off.controller.js';
import { DebtWriteOffRepository } from './debt-write-off.repository.js';
import { DebtWriteOffService } from './debt-write-off.service.js';
import { CoverageAccountRepository } from './coverage-account.repository.js';
import { PaymentCoverageService } from './payment-coverage.service.js';
import { StudentDeleteService } from './student-delete.service.js';

import { GroupPaymentsController } from './group-payments.controller.js';
import { GroupPaymentsService } from './group-payments.service.js';
import { StudentBalancesService } from './student-balances.service.js';
@Module({
  imports: [
    DbModule,
    AuditModule,
    ClockModule,
    SchedulerModule,
    StudentsModule,
    SettingsModule,
    TelegramModule,
    NotificationsModule,
    FilesModule,
  ],
  controllers: [
    GroupPaymentsController,
    PaymentPreviewController,
    EnrollmentPreviewController,
    BillingController,
    DebtorsController,
    SubmissionsController,
    StudentBillingSetupController,
    EnrollmentRemoveController,
    DateCorrectionController,
    StudentDeleteController,
    DebtWriteOffController,
    ReceiptSendController,
  ],
  providers: [
    PaymentSubjectService,
    ClosedMonthRepository,
    ClosedMonthStornoService,
    GroupPaymentsService,
    StudentBalancesService,
    DebtWriteOffRepository,
    DebtWriteOffService,
    CoverageAccountRepository,
    FutureMonthsRepository,
    PaymentCoverageService,
    MonthCloseRepository,
    MonthCloseService,
    BillingRepository,
    BillingBalanceRepository,
    BillingGeneratorService,
    BillingService,
    BillingCron,
    PaymentsService,
    PaymentReceiptsService,
    PaymentPreviewService,
    FirstMonthQuoteService,
    DiscountListService,
    DiscountPreviewService,
    EnrollmentPreviewService,
    CashDayService,
    PaymentHistoryService,
    UnpaidListService,
    PaymentViewService,
    DiscountsRepository,
    DiscountsService,
    StornoCashRepository,
    StornoCashService,
    DebtorsRepository,
    DebtorsService,
    DebtCallsService,
    DebtRemindersService,
    BulkRemindersService,
    ReceiptPdfService,
    SubmissionChecksRepository,
    SubmissionsRepository,
    SubmissionStaffNotifier,
    SubmissionsService,
    StudentBillingSetupService,
    EnrollmentBillingService,
    EnrollmentRemoveService,
    EnrollmentArchive,
    DateCorrectionRepository,
    DateRebillService,
    DateCorrectionService,
    StudentDeleteService,
  ],
  exports: [
    PaymentSubjectService,
    BillingService,
    BillingRepository,
    BillingBalanceRepository,
    BillingGeneratorService,
    PaymentsService,
    DiscountsService,
    DiscountsRepository,
    StornoCashService,
    StornoCashRepository,
    DebtorsService,
    DebtorsRepository,
    ReceiptPdfService,
    SubmissionsService,
    SubmissionsRepository,
  ],
})
export class BillingModule {}
