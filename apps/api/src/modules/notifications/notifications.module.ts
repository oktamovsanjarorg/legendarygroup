import { NotificationDeliveryService } from './notification-delivery.service.js';
import { Module } from '@nestjs/common';
import { TelegramModule } from '../telegram/index.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsRepository } from './notifications.repository.js';
import { NotificationsService } from './notifications.service.js';
import { NotificationHistoryService } from './notification-history.service.js';

@Module({
  imports: [TelegramModule],
  controllers: [NotificationsController],
  providers: [
    NotificationsRepository,
    NotificationsService,
    NotificationDeliveryService,
    NotificationHistoryService,
  ],
  exports: [NotificationsService, NotificationsRepository, NotificationHistoryService],
})
export class NotificationsModule {}
