import { Module } from '@nestjs/common';
import { ClockModule } from '../../common/clock/clock.module.js';
import { DbModule } from '../../common/db/db.module.js';
import { DownloadsModule } from '../downloads/index.js';
import { OrgModule } from '../org/index.js';
import { SettingsModule } from '../settings/index.js';
import { StudentsModule } from '../students/index.js';
import { TestsModule } from '../tests/index.js';
import { ResultsDeliveryService } from './results-delivery.service.js';
import { ResultsFilesService } from './results-files.service.js';
import { ResultsDetailRepository } from './results-detail.repository.js';
import { ResultsController } from './results.controller.js';
import { ResultsRepository } from './results.repository.js';
import { ResultsService } from './results.service.js';

/** «Natijalar» hisobotlari (T-211…T-214). */
@Module({
  imports: [
    ClockModule,
    DbModule,
    DownloadsModule,
    OrgModule,
    SettingsModule,
    StudentsModule,
    TestsModule,
  ],
  controllers: [ResultsController],
  providers: [
    ResultsRepository,
    ResultsDetailRepository,
    ResultsService,
    ResultsFilesService,
    ResultsDeliveryService,
  ],
  exports: [ResultsService, ResultsFilesService, ResultsDeliveryService],
})
export class ResultsModule {}
