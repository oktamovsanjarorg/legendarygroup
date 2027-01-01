import { Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type BulkReminderInput,
  type BulkReminderPreview,
  BulkReminderRequest,
  type BulkReminderResponse,
  DebtorListQuery,
  type DebtorListQueryInput,
  type DebtorListResponse,
  type SendReminderResponse,
} from '@lg/contracts';
import type { FastifyReply } from 'fastify';
import { Audit, NoAudit } from '../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody, ZodQuery } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { BulkRemindersService } from './bulk-reminders.service.js';
import { DebtRemindersService } from './debt-reminders.service.js';
import { DebtorsService } from './debtors.service.js';

@ApiTags('Billing: Debtors')
@ApiBearerAuth()
@Controller('billing/debtors')
export class DebtorsController {
  constructor(
    @Inject(DebtorsService) private readonly debtors: DebtorsService,
    @Inject(DebtRemindersService) private readonly reminders: DebtRemindersService,
    @Inject(BulkRemindersService) private readonly bulk: BulkRemindersService,
  ) {}

  @Get()
  @RequirePermission('billing.view')
  @NoAudit('GET query')
  @ApiOperation({ summary: 'W-15 Qarzdorlar roʻyxati (aging, saralash, filtr)' })
  async getDebtors(
    @CurrentUser() user: RequestUser,
    @ZodQuery(DebtorListQuery) query: DebtorListQueryInput,
  ): Promise<DebtorListResponse> {
    return this.debtors.getDebtors(user, query);
  }

  @Get('export')
  @RequirePermission('billing.view')
  @NoAudit('GET export')
  @ApiOperation({ summary: 'W-15 Qarzdorlar roʻyxatini CSV formatida yuklab olish' })
  async exportCsv(
    @CurrentUser() user: RequestUser,
    @ZodQuery(DebtorListQuery) query: DebtorListQueryInput,
    @Res() res: FastifyReply,
  ): Promise<void> {
    const csv = await this.debtors.exportDebtorsCsv(user, query);
    res.header('Content-Type', 'text/csv; charset=utf-8');
    res.header('Content-Disposition', 'attachment; filename="debtors.csv"');
    res.send(csv);
  }

  @Get('remind-preview')
  @RequirePermission('billing.view')
  @NoAudit('GET query')
  @ApiOperation({ summary: 'T-561 Ommaviy eslatma: kimga va qanday matn ketadi' })
  async previewReminders(
    @CurrentUser() user: RequestUser,
    @ZodQuery(DebtorListQuery) query: DebtorListQueryInput,
  ): Promise<BulkReminderPreview> {
    return this.bulk.preview(user, query);
  }

  @Post('remind')
  @HttpCode(200)
  @RequirePermission('billing.view', 'payment.create')
  @Audit({ action: 'payment_reminder.send_many', entity: 'payment_reminder' })
  @ApiOperation({ summary: 'T-561 Koʻrib chiqilgan qarzdorlar ota-onasiga eslatma' })
  async remindMany(
    @CurrentUser() user: RequestUser,
    @ZodBody(BulkReminderRequest) body: BulkReminderInput,
  ): Promise<BulkReminderResponse> {
    return this.bulk.send(user, body.studentIds);
  }

  @Post(':studentId/remind')
  @RequirePermission('billing.view', 'payment.create')
  @Audit({ action: 'payment_reminder.send', entity: 'payment_reminder' })
  @ApiOperation({ summary: 'Qarzdor oʻquvchi ota-onasiga qoʻlda eslatma yuborish' })
  async remindStudent(
    @CurrentUser() user: RequestUser,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ): Promise<SendReminderResponse> {
    return this.reminders.sendManual(user, studentId);
  }
}
