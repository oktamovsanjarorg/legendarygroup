import { Controller, HttpCode, HttpStatus, Inject, Post, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { InternalTokenGuard } from '../../common/guards/internal-token.guard.js';
import { BotBlocksService } from './bot-blocks.service.js';

const Body_ = z.object({ telegramId: z.string().regex(/^\d{1,20}$/) });

/** Bot → API: foydalanuvchi botga yozdi (/start) — «bloklagan» belgisi olinadi. */
@Public()
@NoAudit('Faqat belgini olib tashlaydi')
@ApiTags('Internal')
@ApiSecurity('internal-token')
@UseGuards(InternalTokenGuard)
@Controller('internal/bot-blocks')
export class BotBlocksInternalController {
  constructor(@Inject(BotBlocksService) private readonly service: BotBlocksService) {}

  @Post('reachable')
  @HttpCode(HttpStatus.OK)
  async reachable(@ZodBody(Body_) body: z.output<typeof Body_>) {
    await this.service.reachable(BigInt(body.telegramId));
    return { ok: true };
  }
}
