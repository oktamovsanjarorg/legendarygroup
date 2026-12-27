import { Controller, HttpCode, HttpStatus, Inject, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import {
  BotAbsenceAnswerRequest,
  type BotAbsenceAnswerResult,
  BotAbsenceNoticeRequest,
  type BotAbsenceNoticeResult,
  BotAbsenceOptionsRequest,
  type BotAbsenceOptionsResult,
} from '@lg/contracts';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { InternalTokenGuard } from '../../common/guards/internal-token.guard.js';
import { AbsenceAskService } from './absence-ask.service.js';
import { AbsenceNoticesService } from './absence-notices.service.js';

/** Bot uchun (BR-31a, FR-ATT-7): «Nega kelmadi?» javobi va «Darsga kelolmayman». */
@Public()
@NoAudit('Servis ichida (absence_reason.answer, absence_notice.create) — bajaruvchi bilan')
@ApiTags('Internal')
@ApiSecurity('internal-token')
@UseGuards(InternalTokenGuard)
@Controller('internal/absence')
export class InternalAbsenceController {
  constructor(
    @Inject(AbsenceAskService) private readonly asks: AbsenceAskService,
    @Inject(AbsenceNoticesService) private readonly notices: AbsenceNoticesService,
  ) {}

  @Post('answer')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'BR-31a: ota-ona yoki oʻquvchi kelmaslik sababini aytdi' })
  answer(
    @ZodBody(BotAbsenceAnswerRequest) body: BotAbsenceAnswerRequest,
  ): Promise<BotAbsenceAnswerResult> {
    return this.asks.answer(body);
  }

  @Post('options')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FR-ATT-7: kim uchun va qaysi dars kunlari' })
  options(
    @ZodBody(BotAbsenceOptionsRequest) body: BotAbsenceOptionsRequest,
  ): Promise<BotAbsenceOptionsResult> {
    return this.notices.optionsFor(body.telegramId);
  }

  @Post('notice')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FR-ATT-7: botdan oldindan aytilgan kelmaslik' })
  notice(
    @ZodBody(BotAbsenceNoticeRequest) body: BotAbsenceNoticeRequest,
  ): Promise<BotAbsenceNoticeResult> {
    return this.notices.createFromBot(body);
  }
}
