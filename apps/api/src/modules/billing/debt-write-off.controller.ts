import { Controller, Get, Inject, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  DebtWriteOffPreviewQuery,
  type DebtWriteOffPreview,
  type DebtWriteOffPreviewQueryInput,
  DebtWriteOffRequest,
  type DebtWriteOffInput,
  type DebtWriteOffResult,
} from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody, ZodQuery } from '../../common/decorators/zod.decorators.js';
import { DebtWriteOffService } from './debt-write-off.service.js';

@ApiTags('Billing: Debt write-off')
@ApiBearerAuth()
@Controller('billing/debt-write-off')
export class DebtWriteOffController {
  constructor(@Inject(DebtWriteOffService) private readonly svc: DebtWriteOffService) {}

  @Get('preview')
  @RequirePermission('debt.write_off')
  @NoAudit('GET preview')
  @ApiOperation({ summary: 'BR-39: tanlangan oygacha kechiriladigan qarz (koʻrib chiqish)' })
  async preview(
    @ZodQuery(DebtWriteOffPreviewQuery) query: DebtWriteOffPreviewQueryInput,
  ): Promise<DebtWriteOffPreview> {
    return this.svc.preview(query.throughPeriod);
  }

  @Post()
  @RequirePermission('debt.write_off')
  @NoAudit('DebtWriteOffService ichida (har oʻquvchiga)')
  @ApiOperation({ summary: 'BR-39: qarzni hisobdan chiqarish — hisobni noldan boshlash' })
  async writeOff(
    @Req() req: FastifyRequest,
    @ZodBody(DebtWriteOffRequest) body: DebtWriteOffInput,
  ): Promise<DebtWriteOffResult> {
    return this.svc.writeOff(body, auditContext(req));
  }
}
