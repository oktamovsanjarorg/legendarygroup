import { Controller, HttpCode, HttpStatus, Inject, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { BotChatInboxRequest, type BotChatInboxResult } from '@lg/contracts';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { InternalTokenGuard } from '../../common/guards/internal-token.guard.js';
import { ChatInboxService } from './chat-inbox.service.js';

/** Bot uchun (ADR 0012): botga kelgan xabar. */
@Public()
@NoAudit('ChatService ichida (xodim javobi — chat.reply)')
@ApiTags('Internal')
@ApiSecurity('internal-token')
@UseGuards(InternalTokenGuard)
@Controller('internal/chat')
export class InternalChatController {
  constructor(@Inject(ChatInboxService) private readonly inbox: ChatInboxService) {}

  @Post('inbox')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'ADR 0012: ota-ona/oʻquvchi xabari yoki xodimning kartaga Replyi' })
  fromBot(@ZodBody(BotChatInboxRequest) body: BotChatInboxRequest): Promise<BotChatInboxResult> {
    return this.inbox.fromBot(body);
  }
}
