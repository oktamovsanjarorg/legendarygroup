import { NotificationsModule } from '../notifications/index.js';
import { TestResultsNotifier } from './test-results-notifier.js';
import { Module } from '@nestjs/common';
import { AuditModule } from '../../common/audit/audit.module.js';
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
import { PaperExcelService } from './paper-excel.service.js';
import { PaperAnswersService } from './paper-answers.service.js';
import { TestAnalysisService } from './test-analysis.service.js';
import { TestRaschService } from './test-rasch.service.js';
import { TestsController } from './tests.controller.js';
import { TestsRepository } from './tests.repository.js';
import { TestsService } from './tests.service.js';

@Module({
  imports: [
    DbModule,
    AuditModule,
    OrgModule,
    StudentsModule,
    OutboxModule,
    NotificationsModule,
    FilesModule,
  ],
  controllers: [
    QuestionTestsController,
    TestsController,
    OnlineTestsController,
    AttemptsController,
    MyTestsController,
  ],
  providers: [
    TestsRepository,
    ExcelTestService,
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
    PaperAnswersService,
    PaperExcelService,
    AttemptsRepository,
    AttemptsService,
    AttemptsCron,
    OnlineTestNotifier,
    AttemptsRegradeService,
  ],
  exports: [TestsService, TestsRepository, ExcelTestService, ChildTestsService],
})
export class TestsModule {}
