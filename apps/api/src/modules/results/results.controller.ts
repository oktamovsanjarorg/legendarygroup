import { Controller, Get, HttpCode, HttpStatus, Inject, Post, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  AttentionQuery,
  type AttentionQueryInput,
  type AttentionResponse,
  JournalQuery,
  type JournalQueryInput,
  type JournalResponse,
  OverviewQuery,
  ResultsFileRequest,
  type ResultsLinkResponse,
  ResultsSendRequest,
  type ResultsSendResult,
  type OverviewQueryInput,
  type OverviewResponse,
  StudentResultsQuery,
  type StudentResultsQueryInput,
  type StudentResultsResponse,
  TestResultsQuery,
  type TestResultsQueryInput,
  type TestResultsResponse,
} from '@lg/contracts';
import { Audit, NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody, ZodQuery } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { ResultsDeliveryService } from './results-delivery.service.js';
import { ResultsFilesService } from './results-files.service.js';
import { ResultsService } from './results.service.js';

/**
 * «Natijalar» (T-211): ekranda ko'rish uchun JSON. Fayl (PDF/Excel) va botga yuborish — T-212/213.
 * Guruh hisobotlari — `group.view` (Director, Admin, Ustoz) + guruh scope'i service'da;
 * o'quvchi hisoboti — `results.view` (ota-ona ham) + o'quvchi scope'i.
 */
@ApiTags('Results')
@Controller('results')
export class ResultsController {
  constructor(
    @Inject(ResultsService) private readonly service: ResultsService,
    @Inject(ResultsFilesService) private readonly files: ResultsFilesService,
    @Inject(ResultsDeliveryService) private readonly delivery: ResultsDeliveryService,
  ) {}

  @Get('journal')
  @RequirePermission('group.view')
  @NoAudit('Guruh jurnali (oʻqish)')
  @ApiOperation({ summary: 'T-211: guruh jurnali — davomat, uyga vazifa, faollik, testlar' })
  journal(
    @CurrentUser() user: RequestUser,
    @ZodQuery(JournalQuery) q: JournalQueryInput,
  ): Promise<JournalResponse> {
    return this.service.journal(user, q);
  }

  @Get('student')
  @RequirePermission('results.view')
  @NoAudit('Oʻquvchi hisoboti (oʻqish)')
  @ApiOperation({
    summary: 'T-211: oʻquvchi hisoboti — barcha guruhlari, darslar, testlar, izohlar',
  })
  student(
    @CurrentUser() user: RequestUser,
    @ZodQuery(StudentResultsQuery) q: StudentResultsQueryInput,
  ): Promise<StudentResultsResponse> {
    return this.service.student(user, q);
  }

  @Get('overview')
  @RequirePermission('group.view')
  @NoAudit('Umumiy natijalar (oʻqish)')
  @ApiOperation({ summary: 'T-211: umumiy — guruhlar, ustozlar yoki kurslar kesimida' })
  overview(
    @CurrentUser() user: RequestUser,
    @ZodQuery(OverviewQuery) q: OverviewQueryInput,
  ): Promise<OverviewResponse> {
    return this.service.overview(user, q);
  }

  @Get('test')
  @RequirePermission('group.view')
  @NoAudit('Test natijalari (oʻqish)')
  @ApiOperation({ summary: 'T-211: bitta test natijalari — oʻrin, boʻlimlar, yozmaganlar' })
  test(
    @CurrentUser() user: RequestUser,
    @ZodQuery(TestResultsQuery) q: TestResultsQueryInput,
  ): Promise<TestResultsResponse> {
    return this.service.test(user, q);
  }

  @Get('attention')
  @RequirePermission('group.view')
  @NoAudit('Eʼtibor talab qiladiganlar (oʻqish)')
  @ApiOperation({ summary: 'T-211: davomati past, uyga vazifa topshirmagan, natijasi tushgan' })
  attention(
    @CurrentUser() user: RequestUser,
    @ZodQuery(AttentionQuery) q: AttentionQueryInput,
  ): Promise<AttentionResponse> {
    return this.service.attention(user, q);
  }

  /**
   * Fayl to'g'ridan-to'g'ri (brauzer, test). Mini App'da — T-213 havolasi va bot kartochkasi.
   * Ruxsat hisobotning o'zida (`results.view` — eng kengi; guruh hisobotlari service'da 403).
   */
  @Post('file')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('results.view')
  @NoAudit('Natijalar fayli (oʻqish)')
  @ApiOperation({ summary: 'T-212: natijalar hisobotini PDF yoki Excel faylida olish' })
  async file(
    @CurrentUser() user: RequestUser,
    @ZodBody(ResultsFileRequest) body: ResultsFileRequest,
    @Res() res: FastifyReply,
  ): Promise<void> {
    const f = await this.files.render(user, body.request, body.format);
    res.header('Content-Type', f.mimeType);
    res.header('Content-Disposition', `attachment; filename="${f.filename}"`);
    res.send(f.buffer);
  }

  /** T-213: Telegram `downloadFile` uchun 10 daqiqalik havola (ADR 0011). */
  @Post('link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('results.view')
  @Audit({ action: 'results.download', entity: 'report' })
  @ApiOperation({ summary: 'T-213: natijalar faylini yuklab olish havolasi' })
  link(
    @CurrentUser() user: RequestUser,
    @ZodBody(ResultsFileRequest) body: ResultsFileRequest,
    @Req() req: FastifyRequest,
  ): Promise<ResultsLinkResponse> {
    return this.delivery.link(user, body, auditContext(req));
  }

  /** T-213: PDF va Excel bitta Rich Message kartochkasida — soʻragan foydalanuvchi chatiga. */
  @Post('send')
  @HttpCode(HttpStatus.ACCEPTED)
  @RequirePermission('results.view')
  @Audit({ action: 'results.send', entity: 'report' })
  @ApiOperation({ summary: 'T-213: natijalar hisobotini bot chatiga kartochka qilib yuborish' })
  send(
    @CurrentUser() user: RequestUser,
    @ZodBody(ResultsSendRequest) body: ResultsSendRequest,
    @Req() req: FastifyRequest,
  ): Promise<ResultsSendResult> {
    return this.delivery.send(user, body.request, auditContext(req));
  }
}
