import { NotificationsModule } from '../notifications/index.js';
import { TestResultsNotifier } from './test-results-notifier.js';
import { Module } from '@nestjs/common';
import { AuditModule } from '../../common/audit/audit.module.js';
import { AttendanceModule } from '../attendance/index.js';
import { DbModule } from '../../common/db/db.module.js';
import { FilesModule } from '../files/index.js';
import { TestTemplateDeliveryService } from './test-template-delivery.service.js';
import { OutboxModule } from '../outbox/index.js';
import { OrgModule } from '../org/index.js';
import { StudentsModule } from '../students/index.js';
import { AttemptsController, MyTestsController } from './attempts.controller.js';
import { AttemptsCron } from './attempts.cron.js';
import { OnlineTestNotifier } from './online-test-notifier.js';
import { AttemptsRegradeService } from './attempts-regrade.service.js';
import { AttemptsRepository } from './attempts.repository.js';
import { AttemptsService } from './attempts.service.js';
import { ExcelTestService } from './excel-test.service.js';
import { OnlineTestsController } from './online-tests.controller.js';
import { OnlineTestsRepository } from './online-tests.repository.js';
import { ChildTestsService } from './child-tests.service.js';
import { MyTestsService } from './my-tests.service.js';
import { QuestionTestsController } from './question-tests.controller.js';
import { QuestionTestsService } from './question-tests.service.js';
import { OnlineTestsService } from './online-tests.service.js';
import { PaperReportService } from './excel/paper-report.service.js';
import { PaperExcelService } from './paper-excel.service.js';
import { PaperAnswersService } from './paper-answers.service.js';
import { TestAnalysisService } from './test-analysis.service.js';
import { TestRaschService } from './test-rasch.service.js';
import { RaschKeepService } from './rasch-keep.service.js';
import { TestsController } from './tests.controller.js';
import { OnlineTestViewService } from './online-test-view.service.js';
import { PaperTestsController } from './paper-tests.controller.js';
import { TeacherTestsRepository } from './teacher-tests.repository.js';
import { TeacherTestsService } from './teacher-tests.service.js';
import { TestAccessService } from './test-access.service.js';
import { TestKeyService } from './test-key.service.js';
import { TestPublishService } from './test-publish.service.js';
import { TestRosterService } from './test-roster.service.js';
import { TestSendingService } from './test-sending.service.js';
import { TestTargetsRepository } from './test-targets.repository.js';
import { TestsRepository } from './tests.repository.js';
import { ExcelDraftService } from './excel/excel-draft.service.js';
import { ExcelImportController } from './excel/excel-import.controller.js';
import { ExcelImportRepository } from './excel/excel-import.repository.js';
import { ExcelImportService } from './excel/excel-import.service.js';
import { ExcelSaveService } from './excel/excel-save.service.js';
import { ExcelViewService } from './excel/excel-view.service.js';
import { ExcelPeopleService } from './excel/excel-people.service.js';
import { ImportDirectoryService } from './excel/import-directory.service.js';
import { TestImportReader } from './test-import.reader.js';
import { NameMemoryService } from './excel/name-memory.service.js';
import { ImportStudentsRepository } from './import-students.repository.js';
import { TestImportService } from './test-import.service.js';
import { TestsService } from './tests.service.js';

@Module({
  imports: [
    DbModule,
    AttendanceModule,
    AuditModule,
    OrgModule,
    StudentsModule,
    OutboxModule,
    NotificationsModule,
    FilesModule,
  ],
  controllers: [
    ExcelImportController,
    QuestionTestsController,
    TestsController,
    OnlineTestsController,
    PaperTestsController,
    AttemptsController,
    MyTestsController,
  ],
  providers: [
    TestTargetsRepository,
    TestAccessService,
    TestRosterService,
    TestPublishService,
    TestSendingService,
    TestKeyService,
    OnlineTestViewService,
    TeacherTestsRepository,
    TeacherTestsService,
    TestsRepository,
    ExcelTestService,
    ImportStudentsRepository,
    ImportDirectoryService,
    ExcelPeopleService,
    TestImportReader,
    NameMemoryService,
    ExcelImportRepository,
    ExcelDraftService,
    ExcelViewService,
    ExcelSaveService,
    ExcelImportService,
    TestImportService,
    TestsService,
    TestResultsNotifier,
    TestTemplateDeliveryService,
    OnlineTestsRepository,
    OnlineTestsService,
    QuestionTestsService,
    MyTestsService,
    ChildTestsService,
    TestAnalysisService,
    TestRaschService,
    PaperReportService,
    RaschKeepService,
    PaperAnswersService,
    PaperExcelService,
    AttemptsRepository,
    AttemptsService,
    AttemptsCron,
    OnlineTestNotifier,
    AttemptsRegradeService,
  ],
  exports: [
    TestsService,
    TestsRepository,
    ExcelTestService,
    ChildTestsService,
    TestAccessService,
    PaperReportService,
    ExcelImportService,
  ],
})
export class TestsModule {}
