import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/index.js';
import { FilesModule } from '../files/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { StudentsModule } from '../students/index.js';
import { ChatAlertService } from './chat-alert.service.js';
import { ChatBroadcastService } from './chat-broadcast.service.js';
import { ChatFileService } from './chat-file.service.js';
import { ChatInboxService } from './chat-inbox.service.js';
import { ChatMediaService } from './chat-media.service.js';
import { ChatRosterService } from './chat-roster.service.js';
import { ChatViewService } from './chat-view.service.js';
import { ChatController } from './chat.controller.js';
import { ChatRepository } from './chat.repository.js';
import { ChatService } from './chat.service.js';
import { InternalChatController } from './internal-chat.controller.js';
import { MyChatController } from './my-chat.controller.js';

/** Xabarlar (ADR 0012). */
@Module({
  imports: [BillingModule, FilesModule, NotificationsModule, StudentsModule],
  controllers: [ChatController, MyChatController, InternalChatController],
  providers: [
    ChatRepository,
    ChatService,
    ChatAlertService,
    ChatViewService,
    ChatInboxService,
    ChatMediaService,
    ChatFileService,
    ChatRosterService,
    ChatBroadcastService,
  ],
  exports: [ChatService, ChatViewService],
})
export class ChatModule {}
