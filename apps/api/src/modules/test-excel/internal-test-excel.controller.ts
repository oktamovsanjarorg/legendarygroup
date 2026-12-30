import { BotExcelActionRequest, BotExcelFileRequest, type BotExcelReply } from '@lg/contracts';
import { Controller, HttpCode, HttpStatus, Inject, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { InternalTokenGuard } from '../../common/guards/internal-token.guard.js';
import { TestExcelBotService } from './test-excel-bot.service.js';

/** Bot uchun (T-584): xodim tashlagan Excel fayl va uning tugmalari. */
@Public()
@NoAudit('saqlash — ExcelSaveService ichida (test.excel_import)')
@ApiTags('Internal')
@ApiSecurity('internal-token')
@UseGuards(InternalTokenGuard)
@Controller('internal/test-excel')
export class InternalTestExcelController {
  constructor(@Inject(TestExcelBotService) private readonly bot: TestExcelBotService) {}

  @Post('file')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'T-584: xodim botga Excel fayl yubordi' })
  file(@ZodBody(BotExcelFileRequest) body: BotExcelFileRequest): Promise<BotExcelReply> {
    return this.bot.file(body);
  }

  @Post('action')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'T-584: fayl xabaridagi tugma yoki soʻralgan matn' })
  action(@ZodBody(BotExcelActionRequest) body: BotExcelActionRequest): Promise<BotExcelReply> {
    return this.bot.action(body);
  }
}
