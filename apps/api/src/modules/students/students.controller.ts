import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreateStudentRequest,
  type StudentAccessCodeResult,
  type StudentCounts,
  StudentCountsQuery,
  type StudentDetail,
  StudentListQuery,
  type StudentListResult,
  StaffViewRequest,
  type StaffViewResult,
  UpdateStudentRequest,
} from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody, ZodQuery } from '../../common/decorators/zod.decorators.js';
import { auditContext } from '../../common/audit/request-context.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { FilesService } from '../files/index.js';
import { StaffViewService } from './staff-view.service.js';
import { StudentsQueryService } from './students-query.service.js';
import { StudentIntakeService } from './student-intake.service.js';
import { StudentsService } from './students.service.js';

/**
 * O'quvchilar (T-105, W-07/W-08). O'qish — `student.view` + scope (Ota-ona — o'z farzandi);
 * yozish — `student.manage` (Director, Admin).
 */
@ApiTags('Students')
@ApiBearerAuth()
@Controller('students')
export class StudentsController {
  constructor(
    @Inject(StudentsService) private readonly students: StudentsService,
    @Inject(StudentIntakeService) private readonly intake: StudentIntakeService,
    @Inject(StudentsQueryService) private readonly query: StudentsQueryService,
    @Inject(FilesService) private readonly files: FilesService,
    @Inject(StaffViewService) private readonly staffViews: StaffViewService,
  ) {}

  @Get()
  @RequirePermission('student.view')
  @ApiOperation({ summary: "Ro'yxat/qidiruv: ism, kod, telefon (FR-STU-5)" })
  list(
    @ZodQuery(StudentListQuery) q: z.output<typeof StudentListQuery>,
    @CurrentUser() user: RequestUser,
  ): Promise<StudentListResult> {
    return this.query.list(user, q);
  }

  @Get('counts')
  @RequirePermission('student.view')
  @ApiOperation({ summary: "Bo'limlar soni: faol, guruhsiz, arxiv (qidiruv/filtr bilan)" })
  counts(
    @ZodQuery(StudentCountsQuery) q: z.output<typeof StudentCountsQuery>,
    @CurrentUser() user: RequestUser,
  ): Promise<StudentCounts> {
    return this.query.counts(user, q);
  }

  @Get(':id')
  @RequirePermission('student.view')
  @ApiOperation({ summary: 'Kartochka (field-level filtr — 02 §3)' })
  detail(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ): Promise<StudentDetail> {
    return this.query.detail(user, id);
  }

  @Get(':id/photo')
  @RequirePermission('student.view')
  @ApiOperation({ summary: 'Rasm havolasi (5 daq, scope bilan)' })
  async photo(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ): Promise<{ url: string; expiresAt: string }> {
    return this.files.scopedViewUrl(await this.query.photoFileId(user, id));
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission('student.manage')
  @NoAudit('StudentsService.create ichida')
  @ApiOperation({ summary: "O'quvchi qo'shish (+ ota-onalar, + guruh — Q-97); dublikat — 409" })
  create(
    @ZodBody(CreateStudentRequest) body: z.output<typeof CreateStudentRequest>,
    @Req() req: FastifyRequest,
  ): Promise<StudentDetail> {
    return this.intake.create(auditContext(req), body);
  }

  @Patch(':id')
  @RequirePermission('student.manage')
  @NoAudit('StudentsService.update ichida (before/after)')
  @ApiOperation({ summary: 'Tahrirlash' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(UpdateStudentRequest) body: z.output<typeof UpdateStudentRequest>,
    @Req() req: FastifyRequest,
  ): Promise<StudentDetail> {
    return this.students.update(auditContext(req), id, body);
  }

  @Post(':id/staff-view')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('student.view')
  @NoAudit('StaffViewService ichida (kim, kimni, qachon)')
  @ApiOperation({
    summary:
      "Ko'rish rejimi: o'quvchi/ota-ona nomidan 30 daqiqalik faqat-o'qish tokeni (ega/admin)",
  })
  staffView(
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(StaffViewRequest) body: z.output<typeof StaffViewRequest>,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ): Promise<StaffViewResult> {
    return this.staffViews.open(auditContext(req), user, { studentId: id, ...body });
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('student.manage')
  @NoAudit('StudentsService.setArchived ichida')
  @ApiOperation({ summary: 'Arxivlash (FR-STU-6)' })
  archive(@Param('id', ParseUUIDPipe) id: string, @Req() req: FastifyRequest) {
    return this.students.setArchived(auditContext(req), id, 'archive');
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('student.manage')
  @NoAudit('StudentsService.setArchived ichida')
  @ApiOperation({ summary: 'Arxivdan chiqarish' })
  restore(@Param('id', ParseUUIDPipe) id: string, @Req() req: FastifyRequest) {
    return this.students.setArchived(auditContext(req), id, 'restore');
  }

  @Post(':id/access-code')
  @RequirePermission('student.manage')
  @NoAudit('StudentsService.generateAccessCode ichida')
  @ApiOperation({ summary: 'Shaxsiy 6 xonali kirish kodi yaratish / yangilash (T-126)' })
  generateAccessCode(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ): Promise<StudentAccessCodeResult> {
    return this.students.generateAccessCode(auditContext(req), user, id);
  }

  @Post(':id/telegram-unlink')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('student.manage')
  @NoAudit('StudentsService.unlinkTelegram ichida')
  @ApiOperation({ summary: 'Oʻquvchini Telegramdan uzish (T-126, D6)' })
  unlinkTelegram(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ): Promise<{ success: true }> {
    return this.students.unlinkTelegram(auditContext(req), user, id);
  }
}
