import { Controller, Get, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type ChatSendRequest, ChatSendSchema, type MyChat } from '@lg/contracts';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { AppException } from '../../common/errors/app.exception.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { PeopleDirectoryService } from '../students/index.js';
import { ChatFileService } from './chat-file.service.js';
import { ChatViewService } from './chat-view.service.js';
import { ChatService } from './chat.service.js';

/** Ota-ona va oʻquvchi: oʻz yozishmasi (MG-12, M-STU-05). */
@ApiTags('Chat')
@ApiBearerAuth()
@Controller('chat/me')
export class MyChatController {
  constructor(
    @Inject(ChatService) private readonly chat: ChatService,
    @Inject(ChatViewService) private readonly view: ChatViewService,
    @Inject(ChatFileService) private readonly files: ChatFileService,
    @Inject(PeopleDirectoryService) private readonly people: PeopleDirectoryService,
  ) {}

  @Get()
  @RequirePermission('chat.write')
  @NoAudit('GET')
  @ApiOperation({ summary: 'FR-MSG-1: oʻz yozishmam' })
  mine(@CurrentUser() user: RequestUser): Promise<MyChat> {
    return this.view.mineWithBot(user.id, user.role);
  }

  @Post('messages')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('chat.write')
  @NoAudit('Foydalanuvchi xabari — chat_messages oʻzi jurnal (ADR 0012)')
  @ApiOperation({ summary: 'FR-MSG-1: markazga yozish' })
  async send(
    @CurrentUser() user: RequestUser,
    @ZodBody(ChatSendSchema) body: ChatSendRequest,
  ): Promise<MyChat> {
    const owner = (await this.people.describe([user.id])).get(user.id);
    if (!owner) throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    await this.chat.receive(owner, await this.files.contentOf(user.id, body), 'app', body.key);
    return this.view.mineWithBot(user.id, user.role);
  }
}
