import { ChildNotificationSettingsService } from './child-settings.service.js';
import { NotificationCardService } from './notification-card.service.js';
import { NotificationDeliveryService } from './notification-delivery.service.js';
import { Module } from '@nestjs/common';
import { BotBlocksModule } from '../bot-blocks/index.js';
import { SmsModule } from '../sms/index.js';
import { TelegramModule } from '../telegram/index.js';
import { NotificationsCron } from './notifications.cron.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsRepository } from './notifications.repository.js';
import { NotificationsService } from './notifications.service.js';
import { NotificationHistoryService } from './notification-history.service.js';

@Module({
  imports: [TelegramModule, SmsModule, BotBlocksModule],
  controllers: [NotificationsController],
  providers: [
    NotificationsRepository,
    NotificationsService,
    NotificationsCron,
    NotificationDeliveryService,
    NotificationHistoryService,
    NotificationCardService,
    ChildNotificationSettingsService,
  ],
  exports: [
    NotificationsService,
    NotificationsRepository,
    NotificationHistoryService,
    NotificationCardService,
    ChildNotificationSettingsService,
  ],
})
export class NotificationsModule {}
