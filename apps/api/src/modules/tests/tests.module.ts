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
import { ExcelTestService } from './excel-test.service.js';
import { TestsController } from './tests.controller.js';
import { TestsRepository } from './tests.repository.js';
import { TestsService } from './tests.service.js';
import { EnvService } from '../../config/env.service.js';
import { UtestLinkService } from './utest/utest-link.service.js';
import { UTEST_CLIENT, httpUtestClient } from './utest/utest.client.js';
import { UtestController } from './utest/utest.controller.js';
import { UtestSyncCron } from './utest/utest.cron.js';
import { UtestRepository } from './utest/utest.repository.js';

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
  controllers: [TestsController, UtestController],
  providers: [
    TestsRepository,
    ExcelTestService,
    TestsService,
    TestResultsNotifier,
    TestTemplateDeliveryService,
    UtestRepository,
    UtestLinkService,
    UtestSyncCron,
    {
      // ADR 0010: env bo'lmasa — `null`, endpoint'lar 503 UTEST_DISABLED, cron jim.
      provide: UTEST_CLIENT,
      inject: [EnvService],
      useFactory: (env: EnvService) => {
        const url = env.get('UTEST_API_URL');
        const key = env.get('UTEST_API_KEY');
        return url && key ? httpUtestClient(url, key) : null;
      },
    },
  ],
  exports: [TestsService, TestsRepository, ExcelTestService],
})
export class TestsModule {}
