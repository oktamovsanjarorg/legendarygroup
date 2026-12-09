import { type BotJoinResult, TelegramJoinRequest } from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { Controller, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { NoAudit } from '../../../common/audit/audit.decorator.js';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { Public } from '../../../common/decorators/public.decorator.js';
import { ZodBody } from '../../../common/decorators/zod.decorators.js';
import { AppException } from '../../../common/errors/app.exception.js';
import { type RateLimit, RateLimiter } from '../../../common/rate-limit/rate-limiter.js';
import { EnvService } from '../../../config/env.service.js';
import { verifyContactResponse, verifyInitData } from '../../auth/index.js';
import { JoinRequestsService } from './join-requests.service.js';

/** Bir Telegram akkauntidan — 20 urinish / soat (bot bilan bir xil chegara). */
const JOIN_LIMIT: RateLimit = { scope: 'tg:join', limit: 20, windowS: 60 * 60 };

/**
 * T-229 (Q-131) Mini App C-03: bot oqimining oʻzi — ism + raqam → mos kelsa darhol ulanadi
 * (oʻquvchi yoki T-231 ota-ona), aks holda ustoz kartasi. Kim — `initData`dan; tasdiqlangan
 * raqam — faqat oʻzining imzolangan kontakti. Audit — servis ichida.
 */
@Public()
@NoAudit('JoinRequestsService ichida')
@ApiTags('Auth')
@Controller('auth/telegram')
export class MiniAppJoinController {
  private readonly botToken: string;

  constructor(
    @Inject(JoinRequestsService) private readonly joins: JoinRequestsService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(EnvService) env: EnvService,
  ) {
    this.botToken = env.get('TELEGRAM_BOT_TOKEN');
  }

  @Post('join')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'C-03: havolasiz kelgan — oʻquvchi soʻrovi (ism + raqam)' })
  async join(
    @ZodBody(TelegramJoinRequest) body: z.output<typeof TelegramJoinRequest>,
  ): Promise<BotJoinResult> {
    const now = this.clock.now().getTime();
    const me = verifyInitData(body.initData, this.botToken, now);
    if (!me.ok) throw new AppException(HttpStatus.UNAUTHORIZED, 'INVALID_INIT_DATA');
    await this.limiter.hit(JOIN_LIMIT, String(me.user.id));
    let phone = body.phone ?? '';
    if (body.contact) {
      const c = verifyContactResponse(body.contact, this.botToken, now);
      if (!c.ok || c.userId !== me.user.id)
        throw new AppException(HttpStatus.BAD_REQUEST, 'INVALID_CONTACT');
      phone = c.phone;
    }
    return this.joins.submit({
      telegramId: BigInt(me.user.id),
      username: me.user.username ?? undefined,
      fullName: body.fullName,
      phone,
      phoneVerified: body.contact !== undefined,
    });
  }
}
