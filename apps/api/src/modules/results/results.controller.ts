import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AttentionQuery,
  type AttentionQueryInput,
  type AttentionResponse,
  JournalQuery,
  type JournalQueryInput,
  type JournalResponse,
  OverviewQuery,
  type OverviewQueryInput,
  type OverviewResponse,
  StudentResultsQuery,
  type StudentResultsQueryInput,
  type StudentResultsResponse,
  TestResultsQuery,
  type TestResultsQueryInput,
  type TestResultsResponse,
} from '@lg/contracts';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodQuery } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { ResultsService } from './results.service.js';

/**
 * «Natijalar» (T-211): ekranda ko'rish uchun JSON. Fayl (PDF/Excel) va botga yuborish — T-212/213.
 * Guruh hisobotlari — `group.view` (Director, Admin, Ustoz) + guruh scope'i service'da;
 * o'quvchi hisoboti — `results.view` (ota-ona ham) + o'quvchi scope'i.
 */
@ApiTags('Results')
@Controller('results')
export class ResultsController {
  constructor(@Inject(ResultsService) private readonly service: ResultsService) {}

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
}
