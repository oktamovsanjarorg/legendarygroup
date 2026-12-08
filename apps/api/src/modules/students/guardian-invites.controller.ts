import {
  Controller,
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
  BotGuardianInviteAcceptRequest,
  type BotGuardianInviteAcceptResult,
  BotGuardianInvitePeekRequest,
  type BotGuardianInvitePeekResult,
  type GuardianInviteResult,
} from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { InternalTokenGuard } from '../../common/guards/internal-token.guard.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { GuardianInvitesService } from './guardian-invites.service.js';

/**
 * T-222: ota-ona taklif havolasi. `student.view` + obyekt scope (service): oʻquvchi — faqat oʻzi,
 * ota-ona — oʻz farzandi, ustoz — oʻz guruhidagi, admin/direktor — hammasi.
 */
@ApiTags('Students')
@ApiBearerAuth()
@Controller('students')
export class GuardianInvitesController {
  constructor(@Inject(GuardianInvitesService) private readonly invites: GuardianInvitesService) {}

  @Post(':id/guardian-invite')
  @RequirePermission('student.view')
  @NoAudit('GuardianInvitesService.create ichida')
  @ApiOperation({ summary: 'Ota-onani taklif qilish havolasi (bot, 7 kun, bir martalik)' })
  create(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ): Promise<GuardianInviteResult> {
    return this.invites.create(auditContext(req), user, id);
  }
}

/** Bot uchun ichki endpoint'lar (T-222): havolani tekshirish va qabul qilish. */
@Public()
@NoAudit('GuardianInvitesService.accept ichida')
@ApiTags('Internal')
@ApiSecurity('internal-token')
@UseGuards(InternalTokenGuard)
@Controller('internal/guardian-invite')
export class InternalGuardianInvitesController {
  constructor(@Inject(GuardianInvitesService) private readonly invites: GuardianInvitesService) {}

  @Post('peek')
  @HttpCode(HttpStatus.OK)
  peek(
    @ZodBody(BotGuardianInvitePeekRequest) body: z.output<typeof BotGuardianInvitePeekRequest>,
  ): Promise<BotGuardianInvitePeekResult> {
    return this.invites.peek(body.token);
  }

  @Post('accept')
  @HttpCode(HttpStatus.OK)
  accept(
    @ZodBody(BotGuardianInviteAcceptRequest) body: z.output<typeof BotGuardianInviteAcceptRequest>,
  ): Promise<BotGuardianInviteAcceptResult> {
    return this.invites.accept(body);
  }
}
