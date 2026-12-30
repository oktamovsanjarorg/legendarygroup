import { Controller, Get, Inject, Param, ParseUUIDPipe, Put, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  SetStudentTeacherCodeRequest,
  type StudentTeacherCodes,
  type TeacherCodeSuggestion,
  TeacherCodeSuggestionQuery,
} from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { NoAudit } from '../../../common/audit/audit.decorator.js';
import { auditContext } from '../../../common/audit/request-context.js';
import { RequirePermission } from '../../../common/decorators/access.decorators.js';
import { ZodBody, ZodQuery } from '../../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../../auth/index.js';
import { StudentTeacherCodesService } from './student-teacher-codes.service.js';

/** Titul kodi — yangi oʻquvchi formasi va oʻquvchi kartasi (T-554, Q-146). */
@ApiTags('Teacher codes')
@ApiBearerAuth()
@Controller()
export class StudentTeacherCodesController {
  constructor(
    @Inject(StudentTeacherCodesService) private readonly codes: StudentTeacherCodesService,
  ) {}

  @Get('teacher-codes/suggestion')
  @RequirePermission('student.manage')
  @ApiOperation({ summary: 'Guruh ustozidagi boʻsh titul kodi va yozilgan kod kimniki' })
  suggestion(
    @ZodQuery(TeacherCodeSuggestionQuery) q: z.output<typeof TeacherCodeSuggestionQuery>,
  ): Promise<TeacherCodeSuggestion> {
    return this.codes.suggestion(q);
  }

  @Get('students/:id/teacher-codes')
  @RequirePermission('student.view')
  @ApiOperation({ summary: 'Oʻquvchining titul kodlari (ustozga — faqat oʻziniki)' })
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ): Promise<StudentTeacherCodes> {
    return this.codes.list(user, id);
  }

  @Put('students/:id/teacher-codes')
  @RequirePermission('student.manage')
  @NoAudit('TeacherCodeAssigner.set ichida')
  @ApiOperation({ summary: 'Titul kodini oʻzgartirish; band kod — 409 (kimniki, boʻsh kod)' })
  set(
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(SetStudentTeacherCodeRequest) body: z.output<typeof SetStudentTeacherCodeRequest>,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ): Promise<StudentTeacherCodes> {
    return this.codes.set(auditContext(req), user, id, body);
  }
}
