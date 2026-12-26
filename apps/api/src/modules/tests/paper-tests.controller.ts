import {
  PaperAnswersRequest,
  type PaperAnswersView,
  PaperBatchRequest,
  type PaperBatchResult,
  type PaperImportPreview,
  type PaperRosterItem,
} from '@lg/contracts';
import { Controller, Get, Inject, Param, ParseUUIDPipe, Post, Put, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { Audit, NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { PaperAnswersService } from './paper-answers.service.js';
import { PaperExcelService } from './paper-excel.service.js';
import { TestTemplateDeliveryService } from './test-template-delivery.service.js';

const PaperFileBody = z.object({ fileBase64: z.string().min(1) });

/** T-279 (FR-TST-7): qogʻoz javoblarni kiritish. Hammasi `test.manage` va test doirasi. */
@ApiTags('Tests')
@ApiBearerAuth()
@Controller('tests')
export class PaperTestsController {
  constructor(
    @Inject(PaperAnswersService) private readonly paper: PaperAnswersService,
    @Inject(PaperExcelService) private readonly paperExcel: PaperExcelService,
    @Inject(TestTemplateDeliveryService) private readonly template: TestTemplateDeliveryService,
  ) {}

  @Get(':id/paper')
  @RequirePermission('test.manage')
  @ApiOperation({ summary: 'T-279 Qogʻoz test: oʻquvchilar va kiritilgan javoblar' })
  async paperRoster(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PaperRosterItem[]> {
    return this.paperExcel.roster(actor, id);
  }

  @Put(':id/paper/batch')
  @RequirePermission('test.manage')
  @NoAudit('PaperAnswersService ichida har qator uchun audit')
  @ApiOperation({ summary: 'T-279 Qogʻoz test: Excel qatorlarini saqlash' })
  async enterPaperBatch(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: FastifyRequest,
    @ZodBody(PaperBatchRequest) req: PaperBatchRequest,
  ): Promise<PaperBatchResult> {
    return this.paper.batch(actor, id, req, auditContext(httpReq));
  }

  @Get(':id/paper/template.xlsx')
  @RequirePermission('test.manage')
  @NoAudit('GET template')
  @ApiOperation({ summary: 'T-279 Qogʻoz test: Excel shablon (kod, F.I.Sh, Javoblar)' })
  async paperTemplate(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const { buffer } = await this.paperExcel.template(actor, id);
    reply
      .header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('Content-Disposition', `attachment; filename="paper-answers-${id}.xlsx"`)
      .send(buffer);
  }

  @Post(':id/paper/template/send')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.template_send', entity: 'test' })
  @ApiOperation({ summary: 'T-279 Qogʻoz test shablonini bot chatiga yuborish' })
  async sendPaperTemplate(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: FastifyRequest,
  ): Promise<{ status: 'queued' }> {
    return this.template.sendPaper(actor, id, auditContext(req));
  }

  @Post(':id/paper/preview')
  @RequirePermission('test.manage')
  @NoAudit('preview calculation')
  @ApiOperation({ summary: 'T-279 Qogʻoz test: Excel javoblarini oldindan koʻrish' })
  async paperPreview(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(PaperFileBody) body: { fileBase64: string },
  ): Promise<PaperImportPreview> {
    return this.paperExcel.preview(actor, id, Buffer.from(body.fileBase64, 'base64'));
  }

  @Put(':id/paper')
  @RequirePermission('test.manage')
  @NoAudit('PaperAnswersService ichida audit yoziladi (eski va yangi ball)')
  @ApiOperation({ summary: 'T-279, FR-TST-7 Qogʻoz test: oʻquvchi javoblari qatori' })
  async enterPaper(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: FastifyRequest,
    @ZodBody(PaperAnswersRequest) req: PaperAnswersRequest,
  ): Promise<PaperAnswersView> {
    return this.paper.enter(actor, id, req, auditContext(httpReq));
  }
}
