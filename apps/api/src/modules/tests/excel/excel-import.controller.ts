import {
  ConfirmExcelImportRequest,
  type ExcelImportView,
  ForgetNameMatchRequest,
  ReplaceExcelImportRequest,
  UpdateExcelImportRequest,
} from '@lg/contracts';
import { Controller, Get, Inject, Param, ParseUUIDPipe, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { NoAudit } from '../../../common/audit/audit.decorator.js';
import { auditContext } from '../../../common/audit/request-context.js';
import { RequirePermission } from '../../../common/decorators/access.decorators.js';
import { ZodBody } from '../../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../../auth/index.js';
import { ExcelImportService } from './excel-import.service.js';
import { NameMemoryService } from './name-memory.service.js';

/** T-586: Excel fayldan test natijasi — koʻrib chiqish, tanlash va saqlash. Faqat faylni yuborgan xodimga. */
@ApiTags('Tests')
@ApiBearerAuth()
@Controller('tests/excel')
export class ExcelImportController {
  constructor(
    @Inject(ExcelImportService) private readonly imports: ExcelImportService,
    @Inject(NameMemoryService) private readonly memory: NameMemoryService,
  ) {}

  @Post('forget')
  @RequirePermission('test.manage')
  @NoAudit('NameMemoryService ichida, oʻchirish bilan bir tranzaksiyada')
  @ApiOperation({ summary: 'T-588 Eslab qolingan «Ha, shu bola» javobini oʻchirish' })
  forget(
    @CurrentUser() actor: RequestUser,
    @Req() httpReq: FastifyRequest,
    @ZodBody(ForgetNameMatchRequest) req: ForgetNameMatchRequest,
  ): Promise<void> {
    return this.memory.forget(actor, req.ids, auditContext(httpReq));
  }

  @Post(':id/replace')
  @RequirePermission('test.manage')
  @NoAudit('qoralama: test va ball hali yozilmagan')
  @ApiOperation({ summary: 'T-588 Koʻrib chiqishdagi faylni almashtirish' })
  replace(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(ReplaceExcelImportRequest) req: ReplaceExcelImportRequest,
  ): Promise<ExcelImportView> {
    const buffer = Buffer.from(req.fileBase64, 'base64');
    return this.imports.replace(actor, id, { buffer, fileName: req.fileName });
  }

  @Get(':id')
  @RequirePermission('test.manage')
  @ApiOperation({ summary: 'T-586 Excel fayldagi natijalar: kim topildi, nima aniqlanmadi' })
  get(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ExcelImportView> {
    return this.imports.get(actor, id);
  }

  @Patch(':id')
  @RequirePermission('test.manage')
  @NoAudit('qoralama: test va ball hali yozilmagan')
  @ApiOperation({ summary: 'T-586 Guruh, nom, sana, eng yuqori ball yoki kalitni tanlash' })
  update(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(UpdateExcelImportRequest) req: UpdateExcelImportRequest,
  ): Promise<ExcelImportView> {
    return this.imports.update(actor, id, req);
  }

  @Post(':id/confirm')
  @RequirePermission('test.manage')
  @NoAudit('ExcelSaveService ichida, saqlash bilan bir tranzaksiyada')
  @ApiOperation({ summary: 'T-586 Natijalarni saqlash (tasdiqlangan qatorlar bilan)' })
  confirm(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: FastifyRequest,
    @ZodBody(ConfirmExcelImportRequest) req: ConfirmExcelImportRequest,
  ): Promise<ExcelImportView> {
    return this.imports.confirm(actor, id, req, auditContext(httpReq));
  }
}
