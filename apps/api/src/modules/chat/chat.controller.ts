import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type ChatListQuery,
  ChatListQuerySchema,
  type ChatPeopleQuery,
  ChatPeopleQuerySchema,
  type ChatPerson,
  type ChatSendRequest,
  ChatSendSchema,
  type ChatThread,
  type ChatThreadList,
  type ChatWaitingCount,
} from '@lg/contracts';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { Authenticated } from '../../common/decorators/access.decorators.js';
import { ZodBody, ZodQuery } from '../../common/decorators/zod.decorators.js';
import { auditContext, CurrentUser, type RequestUser } from '../auth/index.js';
import { ChatMediaService } from './chat-media.service.js';
import { ChatViewService } from './chat-view.service.js';
import { ChatService } from './chat.service.js';

/**
 * Xodim: Xabarlar (MS-37/38, ADR 0012). Ruxsat — `chat.handle` (hamma) yoki `chat.handle_own`
 * (ustoz, oʻz guruhlari): ikkisidan biri kerak, shuning uchun scope `ChatService.ownersFor`da
 * (ikkalasi ham yoʻq — 403).
 */
@ApiTags('Chat')
@ApiBearerAuth()
@Controller('chat')
export class ChatController {
  constructor(
    @Inject(ChatService) private readonly chat: ChatService,
    @Inject(ChatViewService) private readonly view: ChatViewService,
    @Inject(ChatMediaService) private readonly media: ChatMediaService,
  ) {}

  @Get('threads')
  @Authenticated()
  @NoAudit('GET')
  @ApiOperation({ summary: 'FR-MSG-3: suhbatlar roʻyxati' })
  list(
    @CurrentUser() user: RequestUser,
    @ZodQuery(ChatListQuerySchema) query: ChatListQuery,
  ): Promise<ChatThreadList> {
    return this.view.list(user, query);
  }

  @Get('waiting-count')
  @Authenticated()
  @NoAudit('GET')
  @ApiOperation({ summary: 'FR-MSG-3: javob kutayotgan suhbatlar soni (belgi uchun)' })
  async waiting(@CurrentUser() user: RequestUser): Promise<ChatWaitingCount> {
    return { waitingCount: await this.view.waitingCount(user) };
  }

  @Get('people')
  @Authenticated()
  @NoAudit('GET')
  @ApiOperation({ summary: 'FR-MSG-3: «Yangi xabar» — ota-ona/oʻquvchini topish' })
  people(
    @CurrentUser() user: RequestUser,
    @ZodQuery(ChatPeopleQuerySchema) query: ChatPeopleQuery,
  ): Promise<ChatPerson[]> {
    return this.view.searchPeople(user, query.q);
  }

  @Get('threads/:userId')
  @Authenticated()
  @NoAudit('GET')
  @ApiOperation({ summary: 'FR-MSG-4: suhbat — yozishma va bot xabarlari' })
  thread(
    @CurrentUser() user: RequestUser,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<ChatThread> {
    return this.view.thread(user, userId);
  }

  @Post('threads/:userId/messages')
  @HttpCode(HttpStatus.OK)
  @Authenticated()
  @NoAudit('ChatService.reply ichida (chat.reply)')
  @ApiOperation({ summary: 'FR-MSG-2: xodim javobi — egasiga bot orqali' })
  async reply(
    @CurrentUser() user: RequestUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @ZodBody(ChatSendSchema) body: ChatSendRequest,
    @Req() req: FastifyRequest,
  ): Promise<ChatThread> {
    const channel = user.sessionId ? 'web' : 'app';
    await this.chat.reply({
      ctx: auditContext(req),
      actor: user,
      ownerId: userId,
      content: { text: body.text, media: null },
      channel,
    });
    return this.view.thread(user, userId);
  }

  @Post('threads/:userId/handled')
  @HttpCode(HttpStatus.OK)
  @Authenticated()
  @NoAudit('ChatService.markHandled ichida (chat.handled)')
  @ApiOperation({ summary: 'FR-MSG-3: «Javob shart emas»' })
  async handled(
    @CurrentUser() user: RequestUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: FastifyRequest,
  ): Promise<{ ok: true }> {
    await this.chat.markHandled(auditContext(req), user, userId);
    return { ok: true };
  }

  @Get('media/:id')
  @Authenticated()
  @NoAudit('GET')
  @ApiOperation({ summary: 'ADR 0012: xabardagi rasm/ovoz/fayl (Telegramdan)' })
  async file(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: FastifyReply,
  ): Promise<void> {
    const viewer =
      user.role === 'guardian' || user.role === 'student' ? { ownerId: user.id } : { staff: user };
    const f = await this.media.open(id, viewer);
    await res
      .header('Content-Type', f.mime)
      .header('Cache-Control', 'private, max-age=3600')
      .send(f.data);
  }
}
