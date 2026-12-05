import {
  BotExcelRequest,
  type BotExcelResult,
  ImportPreviewFileRequest,
  type ImportPreviewResponse,
  type TestImportTarget,
} from '@lg/contracts';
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
import type { z } from 'zod';
import { NoAudit } from '../../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../../common/decorators/access.decorators.js';
import { Public } from '../../../common/decorators/public.decorator.js';
import { ZodBody } from '../../../common/decorators/zod.decorators.js';
import { InternalTokenGuard } from '../../../common/guards/internal-token.guard.js';
import { CurrentUser, type RequestUser } from '../../auth/index.js';
import { TestBotImportService } from './test-bot-import.service.js';

/** B-04: Mini App MT-08 — botga yuborilgan Excel (`imp_<importId>`). */
@ApiTags('Tests')
@ApiBearerAuth()
@Controller('tests')
export class TestImportsController {
  constructor(@Inject(TestBotImportService) private readonly service: TestBotImportService) {}

  @Get('imports/:importId')
  @RequirePermission('test.manage')
  @NoAudit('GET query')
  @ApiOperation({ summary: 'Bot importi qaysi testniki (B-04)' })
  target(
    @CurrentUser() actor: RequestUser,
    @Param('importId', ParseUUIDPipe) importId: string,
  ): Promise<TestImportTarget> {
    return this.service.target(actor, importId);
  }

  @Post(':id/import-preview-file')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('test.manage')
  @NoAudit('oldindan koʻrish — hech narsa yozilmaydi')
  @ApiOperation({ summary: 'Botga yuborilgan Excel — oldindan koʻrish (B-04)' })
  preview(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(ImportPreviewFileRequest) body: z.output<typeof ImportPreviewFileRequest>,
  ): Promise<ImportPreviewResponse> {
    return this.service.preview(actor, id, body);
  }
}

/** Bot uchun ichki endpoint (B-04): Excel fayli — qaysi test, keyin saqlash. */
@Public()
@NoAudit('TestBotImportService ichida (test.import_upload)')
@ApiTags('Internal')
@ApiSecurity('internal-token')
@UseGuards(InternalTokenGuard)
@Controller('internal/tests')
export class InternalTestsController {
  constructor(@Inject(TestBotImportService) private readonly service: TestBotImportService) {}

  @Post('excel')
  @HttpCode(HttpStatus.OK)
  excel(@ZodBody(BotExcelRequest) body: z.output<typeof BotExcelRequest>): Promise<BotExcelResult> {
    return this.service.fromBot(body);
  }
}
