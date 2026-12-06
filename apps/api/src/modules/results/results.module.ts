import { Module } from '@nestjs/common';
import { ClockModule } from '../../common/clock/clock.module.js';
import { DbModule } from '../../common/db/db.module.js';
import { FilesModule } from '../files/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { OrgModule } from '../org/index.js';
import { SettingsModule } from '../settings/index.js';
import { StudentsModule } from '../students/index.js';
import { DownloadLinksService } from './download-links.service.js';
import { DownloadsController } from './downloads.controller.js';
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
    FilesModule,
    NotificationsModule,
    OrgModule,
    SettingsModule,
    StudentsModule,
  ],
  controllers: [ResultsController, DownloadsController],
  providers: [
    ResultsRepository,
    ResultsDetailRepository,
    ResultsService,
    ResultsFilesService,
    DownloadLinksService,
    ResultsDeliveryService,
  ],
  exports: [ResultsService, ResultsFilesService],
})
export class ResultsModule {}
