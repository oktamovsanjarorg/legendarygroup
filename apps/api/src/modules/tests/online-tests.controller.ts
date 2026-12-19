import {
  type AnswerKeyView,
  CreateOnlineTestRequest,
  DEFAULT_BRANCH_ID,
  type OnlineTestView,
  PaperAnswersRequest,
  type PaperAnswersView,
  PaperBatchRequest,
  type PaperBatchResult,
  type PaperImportPreview,
  type PaperRosterItem,
  type TestAnalysisView,
  type TestRaschView,
  SetAnswerKeyRequest,
  UpdateOnlineTestRequest,
} from '@lg/contracts';
import {
  Controller,
  Get,
  Inject,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { Audit, NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { OnlineTestsService } from './online-tests.service.js';
import { PaperExcelService } from './paper-excel.service.js';
import { TestTemplateDeliveryService } from './test-template-delivery.service.js';
import { PaperAnswersService } from './paper-answers.service.js';
import { TestAnalysisService } from './test-analysis.service.js';
import { TestRaschService } from './test-rasch.service.js';

const PaperFileBody = z.object({ fileBase64: z.string().min(1) });

/** T-272 (FR-TST-1): onlayn test — ustoz tomoni. Hammasi `test.manage` va guruh doirasi. */
@ApiTags('Tests')
@ApiBearerAuth()
@Controller('tests')
export class OnlineTestsController {
  constructor(
    @Inject(OnlineTestsService) private readonly service: OnlineTestsService,
    @Inject(TestAnalysisService) private readonly analysis: TestAnalysisService,
    @Inject(TestRaschService) private readonly rasch: TestRaschService,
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

  @Get(':id/analysis')
  @RequirePermission('test.manage')
  @ApiOperation({ summary: 'FR-TST-6 Savol tahlili' })
  async analyze(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<TestAnalysisView> {
    return this.analysis.analyze(actor, id);
  }

  @Get(':id/rasch')
  @RequirePermission('test.manage')
  @ApiOperation({ summary: 'T-281 Rasch standart ball va daraja (≥ 15 topshiruvchi)' })
  async raschScores(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<TestRaschView> {
    return this.rasch.compute(actor, id);
  }

  @Get(':id/analysis.xlsx')
  @RequirePermission('test.manage')
  @NoAudit('GET analysis export')
  @ApiOperation({ summary: 'FR-TST-6 Savol tahlili (Excel)' })
  async analysisXlsx(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const buffer = await this.analysis.workbook(actor, id);
    reply
      .header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('Content-Disposition', `attachment; filename="test-analysis-${id}.xlsx"`)
      .send(buffer);
  }

  @Post('online')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.online.create', entity: 'test' })
  @ApiOperation({ summary: 'FR-TST-1 Onlayn test yaratish' })
  async create(
    @CurrentUser() actor: RequestUser,
    @ZodBody(CreateOnlineTestRequest) req: CreateOnlineTestRequest,
  ): Promise<OnlineTestView> {
    return this.service.create(actor, DEFAULT_BRANCH_ID, req);
  }

  @Get(':id/online')
  @RequirePermission('test.manage')
  @ApiOperation({ summary: 'FR-TST-1 Onlayn test (kalitsiz)' })
  async get(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OnlineTestView> {
    return this.service.get(actor, id);
  }

  @Patch(':id/online')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.online.update', entity: 'test' })
  @ApiOperation({ summary: 'FR-TST-1 Onlayn test sozlamalari, boʻlimlar, fayl' })
  async update(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(UpdateOnlineTestRequest) req: UpdateOnlineTestRequest,
  ): Promise<OnlineTestView> {
    return this.service.update(actor, id, req);
  }

  @Put(':id/key')
  @RequirePermission('test.manage')
  @NoAudit('OnlineTestsService ichida audit yoziladi (kalitning oʻzisiz)')
  @ApiOperation({ summary: 'FR-TST-1, BR-44 Kalitni kiritish' })
  async setKey(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: FastifyRequest,
    @ZodBody(SetAnswerKeyRequest) req: SetAnswerKeyRequest,
  ): Promise<OnlineTestView> {
    return this.service.setKey(actor, id, req, auditContext(httpReq));
  }

  @Post(':id/questions/:q/void')
  @RequirePermission('test.manage')
  @NoAudit('OnlineTestsService ichida audit yoziladi (oldingi kalit bilan)')
  @ApiOperation({
    summary: 'T-277, BR-42 Savolni bekor qilish — hammaga toʻliq ball, qayta baholash',
  })
  async voidQuestion(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('q', ParseIntPipe) q: number,
    @Req() httpReq: FastifyRequest,
  ): Promise<OnlineTestView> {
    return this.service.voidQuestion(actor, id, q, auditContext(httpReq));
  }

  @Get(':id/key')
  @RequirePermission('test.manage')
  @ApiOperation({ summary: 'ADR 0013 Kalit — faqat xodimga' })
  async getKey(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AnswerKeyView> {
    return this.service.getKey(actor, id);
  }

  @Post(':id/open')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.online.open', entity: 'test' })
  @ApiOperation({ summary: 'FR-TST-1 Testni ochish (kalit toʻliq boʻlsa)' })
  async open(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OnlineTestView> {
    return this.service.open(actor, id);
  }

  @Post(':id/close')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.online.close', entity: 'test' })
  @ApiOperation({ summary: 'FR-TST-1 Testni yopish' })
  async close(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OnlineTestView> {
    return this.service.close(actor, id);
  }
}
