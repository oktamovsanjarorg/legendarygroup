import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import {
  BotJoinInvitePeekRequest,
  type BotJoinInvitePeekResult,
  type GroupInvite,
  OpenGroupInviteRequest,
  SendInviteSheetRequest,
  type SendInviteSheetResult,
  type StudentInviteResult,
} from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { Audit, NoAudit } from '../../../common/audit/audit.decorator.js';
import { auditContext } from '../../../common/audit/request-context.js';
import { RequirePermission } from '../../../common/decorators/access.decorators.js';
import { Public } from '../../../common/decorators/public.decorator.js';
import { ZodBody } from '../../../common/decorators/zod.decorators.js';
import { InternalTokenGuard } from '../../../common/guards/internal-token.guard.js';
import { CurrentUser, type RequestUser } from '../../auth/index.js';
import { InviteSheetService } from './invite-sheet.service.js';
import { JoinInvitesService } from './join-invites.service.js';

/**
 * T-558 (Q-147): oʻquvchi va guruh havolalari (QR). `student.view` + scope (service): ustoz — oʻz
 * oʻquvchisi va guruhi, administrator va direktor — hammasi; oʻquvchi va ota-ona — 403.
 */
@ApiTags('Students')
@ApiBearerAuth()
@Controller()
export class JoinInvitesController {
  constructor(
    @Inject(JoinInvitesService) private readonly invites: JoinInvitesService,
    @Inject(InviteSheetService) private readonly sheets: InviteSheetService,
  ) {}

  @Post('students/:id/self-invite')
  @RequirePermission('student.view')
  @NoAudit('JoinInvitesService.createForStudent ichida')
  @ApiOperation({ summary: 'Oʻquvchining oʻzi uchun havola (bot, 7 kun, bir martalik)' })
  student(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ): Promise<StudentInviteResult> {
    return this.invites.createForStudent(auditContext(req), user, id);
  }

  @Get('groups/:groupId/invite')
  @RequirePermission('student.view')
  @ApiOperation({ summary: 'Guruh havolasining holati' })
  group(
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<GroupInvite> {
    return this.invites.groupInvite(user, groupId);
  }

  @Post('groups/:groupId/invite')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('student.view')
  @NoAudit('JoinInvitesService.openGroup ichida')
  @ApiOperation({ summary: 'Guruh havolasi: amaldagisi yoki yangisi (`replace` — almashtirish)' })
  openGroup(
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @ZodBody(OpenGroupInviteRequest) body: z.output<typeof OpenGroupInviteRequest>,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ): Promise<GroupInvite> {
    return this.invites.openGroup(auditContext(req), user, groupId, body.replace);
  }

  @Delete('groups/:groupId/invite')
  @RequirePermission('student.view')
  @NoAudit('JoinInvitesService.disableGroup ichida')
  @ApiOperation({ summary: 'Guruh havolasini oʻchirish — shu zahoti ishlamaydi' })
  disableGroup(
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ): Promise<GroupInvite> {
    return this.invites.disableGroup(auditContext(req), user, groupId);
  }

  @Post('invite-sheets/send')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('student.view')
  @Audit({ action: 'invite_sheet.send', entity: 'invite_sheet' })
  @ApiOperation({ summary: 'QR varaq (PDF) — soʻragan xodimning bot chatiga' })
  send(
    @ZodBody(SendInviteSheetRequest) body: SendInviteSheetRequest,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ): Promise<SendInviteSheetResult> {
    return this.sheets.send(auditContext(req), user, body);
  }
}

/** Bot uchun: `/start st_…` yoki `g_…` havolasi kimniki. */
@Public()
@NoAudit('Faqat oʻqish')
@ApiTags('Internal')
@ApiSecurity('internal-token')
@UseGuards(InternalTokenGuard)
@Controller('internal/join-invite')
export class InternalJoinInvitesController {
  constructor(@Inject(JoinInvitesService) private readonly invites: JoinInvitesService) {}

  @Post('peek')
  @HttpCode(HttpStatus.OK)
  peek(
    @ZodBody(BotJoinInvitePeekRequest) body: z.output<typeof BotJoinInvitePeekRequest>,
  ): Promise<BotJoinInvitePeekResult> {
    return this.invites.peek(body.token);
  }
}
