import {
  CreateQuestionTestRequest,
  DEFAULT_BRANCH_ID,
  type OnlineTestView,
  QuestionImportRequest,
  type QuestionImportPreview,
  ReplaceQuestionsRequest,
  type TeacherQuestionsView,
} from '@lg/contracts';
import { Controller, Get, Inject, Param, ParseUUIDPipe, Post, Put, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Audit, NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { TestTemplateDeliveryService } from './test-template-delivery.service.js';
import { questionTemplate } from './question-file.js';
import { QuestionTestsService } from './question-tests.service.js';

/** F-07: savollar ilovada — import (Excel/CSV/Word), yaratish va guruh(lar)ga biriktirish. `test.manage`. */
@ApiTags('Tests')
@ApiBearerAuth()
@Controller('tests')
export class QuestionTestsController {
  constructor(
    @Inject(QuestionTestsService) private readonly service: QuestionTestsService,
    @Inject(TestTemplateDeliveryService) private readonly delivery: TestTemplateDeliveryService,
  ) {}

  @Post('online/questions/template/send')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.template_send', entity: 'test' })
  @ApiOperation({ summary: 'F-07 Savollar shablonini bot chatiga yuborish' })
  async sendTemplate(
    @CurrentUser() actor: RequestUser,
    @Req() req: FastifyRequest,
  ): Promise<{ status: 'queued' }> {
    return this.delivery.sendQuestionTemplate(actor, auditContext(req));
  }

  @Get('online/questions/template.xlsx')
  @RequirePermission('test.manage')
  @NoAudit('GET template')
  @ApiOperation({ summary: 'F-07 Savollar Excel shabloni' })
  async template(@Res() reply: FastifyReply): Promise<void> {
    reply
      .header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('Content-Disposition', 'attachment; filename="test-shablon.xlsx"')
      .send(await questionTemplate());
  }

  @Post('online/questions/preview')
  @RequirePermission('test.manage')
  @NoAudit('preview, hech narsa saqlanmaydi')
  @ApiOperation({ summary: 'F-07 Excel/CSV/Word faylni oldindan koʻrish va xatolar' })
  async preview(
    @ZodBody(QuestionImportRequest) req: QuestionImportRequest,
  ): Promise<QuestionImportPreview> {
    return this.service.preview(req);
  }

  @Post('online/questions')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.online.create', entity: 'test' })
  @ApiOperation({ summary: 'F-07 Savollar bilan onlayn test yaratish, guruh(lar)ga biriktirish' })
  async create(
    @CurrentUser() actor: RequestUser,
    @ZodBody(CreateQuestionTestRequest) req: CreateQuestionTestRequest,
  ): Promise<{ tests: OnlineTestView[] }> {
    return { tests: await this.service.createMany(actor, DEFAULT_BRANCH_ID, req) };
  }

  @Get(':id/questions')
  @RequirePermission('test.manage')
  @ApiOperation({ summary: 'F-07 Test savollari (kalit bilan, faqat xodimga)' })
  async list(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<TeacherQuestionsView> {
    return this.service.list(actor, id);
  }

  @Put(':id/questions')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.questions.replace', entity: 'test' })
  @ApiOperation({ summary: 'F-07 Savollarni almashtirish (urinish boshlanmagan boʻlsa)' })
  async replace(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(ReplaceQuestionsRequest) req: ReplaceQuestionsRequest,
  ): Promise<OnlineTestView> {
    return this.service.replace(actor, id, req);
  }
}
