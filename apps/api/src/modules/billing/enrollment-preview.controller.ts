import {
  type FreezePreview,
  FreezePreviewQuery,
  type FreezePreviewQueryInput,
  type TransferPreview,
  TransferPreviewQuery,
  type TransferPreviewQueryInput,
} from '@lg/contracts';
import { Controller, Get, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodQuery } from '../../common/decorators/zod.decorators.js';
import { EnrollmentPreviewService } from './enrollment-preview.service.js';

@ApiTags('Billing')
@ApiBearerAuth()
@Controller('billing')
export class EnrollmentPreviewController {
  constructor(@Inject(EnrollmentPreviewService) private readonly svc: EnrollmentPreviewService) {}

  @Get('transfer-preview')
  @RequirePermission('student.manage')
  @NoAudit('GET — yozuv yoʻq')
  @ApiOperation({ summary: 'Koʻchirishdan oldin: shu oy va keyingi oy (BR-4, Q-103)' })
  transfer(
    @ZodQuery(TransferPreviewQuery) query: TransferPreviewQueryInput,
  ): Promise<TransferPreview> {
    return this.svc.transfer(query);
  }

  @Get('freeze-preview')
  @RequirePermission('student.manage')
  @NoAudit('GET — yozuv yoʻq')
  @ApiOperation({ summary: 'Muzlatishdan oldin: davrga tushadigan darslar (BR-9)' })
  freeze(@ZodQuery(FreezePreviewQuery) query: FreezePreviewQueryInput): Promise<FreezePreview> {
    return this.svc.freeze(query);
  }
}
