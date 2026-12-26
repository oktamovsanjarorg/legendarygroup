import {
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type CorrectEnrollmentDatesInput,
  CorrectEnrollmentDatesRequest,
  EnrollmentDatesInput,
  type EnrollmentDatesResult,
} from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { DateCorrectionService } from './date-correction.service.js';

/** T-537: kelgan/ketgan sana — `student.manage` (Director, Admin). */
@ApiTags('Billing')
@ApiBearerAuth()
@Controller('billing/enrollments/:id/dates')
export class DateCorrectionController {
  constructor(@Inject(DateCorrectionService) private readonly svc: DateCorrectionService) {}

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('student.manage')
  @NoAudit('Koʻrib chiqish — hech narsa yozilmaydi')
  @ApiOperation({ summary: 'T-537: sana tuzatilsa oy hisobi qancha boʻladi' })
  preview(
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(EnrollmentDatesInput) body: EnrollmentDatesInput,
  ): Promise<EnrollmentDatesResult> {
    return this.svc.preview(id, body);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @RequirePermission('student.manage')
  @NoAudit('DateCorrectionService ichida')
  @ApiOperation({ summary: 'T-537: kelgan/ketgan sanani tuzatish va ochiq oylar hisobi' })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(CorrectEnrollmentDatesRequest) body: CorrectEnrollmentDatesInput,
    @Req() req: FastifyRequest,
  ): Promise<EnrollmentDatesResult> {
    return this.svc.correct(auditContext(req), id, body);
  }
}
