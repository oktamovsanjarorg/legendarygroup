import { Module } from '@nestjs/common';
import { ClockModule } from '../../common/clock/clock.module.js';
import { FilesModule } from '../files/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { DownloadLinksService } from './download-links.service.js';
import { DownloadsController } from './downloads.controller.js';
import { FileCardService } from './file-card.service.js';

/** Hisobot fayllarini yetkazish (ADR 0011): yuklab olish havolasi va botga kartochka. */
@Module({
  imports: [ClockModule, FilesModule, NotificationsModule],
  controllers: [DownloadsController],
  providers: [DownloadLinksService, FileCardService],
  exports: [DownloadLinksService, FileCardService],
})
export class DownloadsModule {}
