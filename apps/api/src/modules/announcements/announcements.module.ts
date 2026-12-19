import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/index.js';
import { BillingModule } from '../billing/index.js';
import { FilesModule } from '../files/index.js';
import { BotBlocksModule } from '../bot-blocks/index.js';
import { AnnouncementAudienceRepository } from './announcement-audience.repository.js';
import { AnnouncementAudienceService } from './announcement-audience.service.js';
import { AnnouncementsCron } from './announcements.cron.js';
import { AnnouncementDispatcher } from './announcement-dispatcher.js';
import { AnnouncementsController } from './announcements.controller.js';
import { AnnouncementsRepository } from './announcements.repository.js';
import { AnnouncementsService } from './announcements.service.js';

@Module({
  imports: [NotificationsModule, BillingModule, FilesModule, BotBlocksModule],
  controllers: [AnnouncementsController],
  providers: [
    AnnouncementsRepository,
    AnnouncementAudienceRepository,
    AnnouncementAudienceService,
    AnnouncementsService,
    AnnouncementDispatcher,
    AnnouncementsCron,
  ],
  exports: [AnnouncementsService],
})
export class AnnouncementsModule {}
