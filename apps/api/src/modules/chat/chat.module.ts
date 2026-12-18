import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/index.js';
import { StudentsModule } from '../students/index.js';
import { ChatAlertService } from './chat-alert.service.js';
import { ChatInboxService } from './chat-inbox.service.js';
import { ChatMediaService } from './chat-media.service.js';
import { ChatViewService } from './chat-view.service.js';
import { ChatController } from './chat.controller.js';
import { ChatRepository } from './chat.repository.js';
import { ChatService } from './chat.service.js';
import { InternalChatController } from './internal-chat.controller.js';
import { MyChatController } from './my-chat.controller.js';

/** Xabarlar (ADR 0012). */
@Module({
  imports: [NotificationsModule, StudentsModule],
  controllers: [ChatController, MyChatController, InternalChatController],
  providers: [
    ChatRepository,
    ChatService,
    ChatAlertService,
    ChatViewService,
    ChatInboxService,
    ChatMediaService,
  ],
  exports: [ChatService, ChatViewService],
})
export class ChatModule {}
