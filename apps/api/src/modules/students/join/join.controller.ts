import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import {
  BotJoinDecideRequest,
  type BotJoinDecideResult,
  BotJoinRequest,
  type BotJoinResult,
  BotSelfInviteRequest,
  type BotSelfInviteResult,
  JoinDecision,
  type StudentJoinRequestItem,
} from '@lg/contracts';
import type { z } from 'zod';
import { NoAudit } from '../../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../../common/decorators/access.decorators.js';
import { Public } from '../../../common/decorators/public.decorator.js';
import { ZodBody } from '../../../common/decorators/zod.decorators.js';
import { AppException } from '../../../common/errors/app.exception.js';
import { InternalTokenGuard } from '../../../common/guards/internal-token.guard.js';
import { CurrentUser, type RequestUser } from '../../auth/index.js';
import { JoinBotService } from './join-bot.service.js';
import { JoinRefused, JoinRequestsService } from './join-requests.service.js';

/** T-229: xodim — kutilayotgan oʻquvchi soʻrovlari va qaror (Mini App «Bugun»). */
@ApiTags('Students')
@ApiBearerAuth()
@Controller('students/join-requests')
export class JoinRequestsController {
  constructor(@Inject(JoinRequestsService) private readonly joins: JoinRequestsService) {}

  @Get()
  @RequirePermission('student.view')
  @NoAudit('GET')
  @ApiOperation({ summary: 'T-229: botdan kelgan yangi oʻquvchilar (kutilayotgan)' })
  list(@CurrentUser() user: RequestUser): Promise<StudentJoinRequestItem[]> {
    staffOnly(user);
    return this.joins.list();
  }

  @Post(':id/decide')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('student.view')
  @NoAudit('JoinRequestsService.decide ichida')
  @ApiOperation({ summary: 'T-229: bogʻlash / guruhga qoʻshish / rad etish' })
  async decide(
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(JoinDecision) body: JoinDecision,
    @CurrentUser() user: RequestUser,
  ): Promise<{ result: string }> {
    const role = staffOnly(user);
    try {
      return { result: await this.joins.decide({ userId: user.id, role }, id, body) };
    } catch (err) {
      if (err instanceof JoinRefused)
        throw new AppException(HttpStatus.CONFLICT, 'JOIN_REFUSED', err.message);
      throw err;
    }
  }
}

function staffOnly(user: RequestUser): 'director' | 'admin' | 'teacher' {
  if (user.role === 'director' || user.role === 'admin' || user.role === 'teacher')
    return user.role;
  throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
}

/** Bot uchun ichki endpoint'lar (T-229). */
@Public()
@NoAudit('Servislar ichida')
@ApiTags('Internal')
@ApiSecurity('internal-token')
@UseGuards(InternalTokenGuard)
@Controller('internal/join')
export class InternalJoinController {
  constructor(
    @Inject(JoinRequestsService) private readonly joins: JoinRequestsService,
    @Inject(JoinBotService) private readonly bot: JoinBotService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  submit(@ZodBody(BotJoinRequest) body: z.output<typeof BotJoinRequest>): Promise<BotJoinResult> {
    return this.joins.submit(body);
  }

  @Post('decide')
  @HttpCode(HttpStatus.OK)
  decide(
    @ZodBody(BotJoinDecideRequest) body: z.output<typeof BotJoinDecideRequest>,
  ): Promise<BotJoinDecideResult> {
    return this.bot.decide(body.telegramId, body.data);
  }

  @Post('invite')
  @HttpCode(HttpStatus.OK)
  invite(
    @ZodBody(BotSelfInviteRequest) body: z.output<typeof BotSelfInviteRequest>,
  ): Promise<BotSelfInviteResult> {
    return this.bot.selfInvite(body.telegramId);
  }
}
