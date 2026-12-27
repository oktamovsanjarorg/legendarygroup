import {
  type AnswerKeyView,
  CreateOnlineTestRequest,
  DEFAULT_BRANCH_ID,
  type OnlineTestView,
  SaveOnlineTestRequest,
  type TeacherTestItem,
  type TestAudienceOptions,
  type TestTargets,
  TestTargetsSchema,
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
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Audit, NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { OnlineTestsService } from './online-tests.service.js';
import { TeacherTestsService } from './teacher-tests.service.js';
import { TestKeyService } from './test-key.service.js';
import { TestSendingService } from './test-sending.service.js';
import { TestAnalysisService } from './test-analysis.service.js';
import { TestRaschService } from './test-rasch.service.js';

/** T-272 (FR-TST-1): onlayn test — ustoz tomoni. Hammasi `test.manage` va guruh doirasi. */
@ApiTags('Tests')
@ApiBearerAuth()
@Controller('tests')
export class OnlineTestsController {
  constructor(
    @Inject(OnlineTestsService) private readonly service: OnlineTestsService,
    @Inject(TestAnalysisService) private readonly analysis: TestAnalysisService,
    @Inject(TestRaschService) private readonly rasch: TestRaschService,
    @Inject(TestKeyService) private readonly key: TestKeyService,
    @Inject(TestSendingService) private readonly sending: TestSendingService,
    @Inject(TeacherTestsService) private readonly teacher: TeacherTestsService,
  ) {}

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
    @Req() httpReq: FastifyRequest,
    @ZodBody(CreateOnlineTestRequest) req: CreateOnlineTestRequest,
  ): Promise<OnlineTestView> {
    return this.service.create(actor, DEFAULT_BRANCH_ID, req, auditContext(httpReq));
  }

  @Get('mine')
  @RequirePermission('test.manage')
  @ApiOperation({ summary: 'T-535 «Testlar»: hamma guruhlarim testlari bitta roʻyxatda' })
  async list(
    @CurrentUser() actor: RequestUser,
    @Query('groupId', new ParseUUIDPipe({ optional: true })) groupId?: string,
  ): Promise<TeacherTestItem[]> {
    return this.teacher.list(actor, groupId);
  }

  @Get('whom')
  @RequirePermission('test.manage')
  @ApiOperation({ summary: 'T-535 «Kimga»: tanlash mumkin boʻlgan guruhlar va oʻquvchilar' })
  async whom(@CurrentUser() actor: RequestUser): Promise<TestAudienceOptions> {
    return this.teacher.options(actor);
  }

  @Put(':id/targets')
  @RequirePermission('test.manage')
  @NoAudit('TestSendingService ichida audit yoziladi (oldingi va yangi oluvchilar)')
  @ApiOperation({ summary: 'T-535 Test kimga: guruhlar va tanlangan oʻquvchilar' })
  async setTargets(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: FastifyRequest,
    @ZodBody(TestTargetsSchema) req: TestTargets,
  ): Promise<OnlineTestView> {
    await this.sending.setTargets(actor, id, req, auditContext(httpReq));
    return this.service.get(actor, id);
  }

  @Put(':id/online')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.online.save', entity: 'test' })
  @ApiOperation({ summary: 'T-535 Yuborilmagan testni toʻliq saqlash (va xohlansa yuborish)' })
  async save(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: FastifyRequest,
    @ZodBody(SaveOnlineTestRequest) req: SaveOnlineTestRequest,
  ): Promise<OnlineTestView> {
    return this.service.save(actor, id, req, auditContext(httpReq));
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
  @NoAudit('TestKeyService ichida audit yoziladi (kalitning oʻzisiz)')
  @ApiOperation({ summary: 'FR-TST-1, BR-44 Kalitni kiritish' })
  async setKey(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: FastifyRequest,
    @ZodBody(SetAnswerKeyRequest) req: SetAnswerKeyRequest,
  ): Promise<OnlineTestView> {
    return this.key.set(actor, id, req, auditContext(httpReq));
  }

  @Post(':id/questions/:q/void')
  @RequirePermission('test.manage')
  @NoAudit('TestKeyService ichida audit yoziladi (oldingi kalit bilan)')
  @ApiOperation({
    summary: 'T-277, BR-42 Savolni bekor qilish — hammaga toʻliq ball, qayta baholash',
  })
  async voidQuestion(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('q', ParseIntPipe) q: number,
    @Req() httpReq: FastifyRequest,
  ): Promise<OnlineTestView> {
    return this.key.voidQuestion(actor, id, q, auditContext(httpReq));
  }

  @Get(':id/key')
  @RequirePermission('test.manage')
  @ApiOperation({ summary: 'ADR 0013 Kalit — faqat xodimga' })
  async getKey(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AnswerKeyView> {
    return this.key.get(actor, id);
  }

  @Post(':id/open')
  @RequirePermission('test.manage')
  @NoAudit('TestSendingService ichida audit yoziladi (ochilish va yopilish vaqti)')
  @ApiOperation({ summary: 'FR-TST-1 Testni ochish (kalit, savollar va oluvchi boʻlsa)' })
  async open(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: FastifyRequest,
  ): Promise<OnlineTestView> {
    await this.sending.open(actor, id, auditContext(httpReq));
    return this.service.get(actor, id);
  }

  @Post(':id/close')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.online.close', entity: 'test' })
  @ApiOperation({ summary: 'FR-TST-1 Testni yopish' })
  async close(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OnlineTestView> {
    await this.sending.close(actor, id);
    return this.service.get(actor, id);
  }
}
