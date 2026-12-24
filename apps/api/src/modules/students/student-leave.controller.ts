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
import { type LeaveStudentInput, LeaveStudentRequest, type StudentDetail } from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { StudentLeaveService } from './student-leave.service.js';

/** T-530 «Ketdi»: guruhdan chiqarish va arxivlash — bitta amal (Director, Admin). */
@ApiTags('Students')
@ApiBearerAuth()
@Controller('students')
export class StudentLeaveController {
  constructor(@Inject(StudentLeaveService) private readonly svc: StudentLeaveService) {}

  @Post(':id/leave')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('student.manage')
  @NoAudit('EnrollmentsService.end va StudentsService.setArchived ichida')
  @ApiOperation({ summary: '«Ketdi»: hamma guruhdan chiqarish + arxiv (FR-STU-3, FR-STU-6)' })
  leave(
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(LeaveStudentRequest) body: LeaveStudentInput,
    @Req() req: FastifyRequest,
  ): Promise<StudentDetail> {
    return this.svc.leave(auditContext(req), id, body);
  }
}
