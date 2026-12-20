import { Controller, Get, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { BotBlockedList } from '@lg/contracts';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { BotBlocksService } from './bot-blocks.service.js';

@ApiTags('Announcements')
@ApiBearerAuth()
@Controller('bot-blocks')
export class BotBlocksController {
  constructor(@Inject(BotBlocksService) private readonly service: BotBlocksService) {}

  /** Faqat direktor va administrator (`student.manage`): ustozda bu ruxsat yo'q. */
  @Get()
  @RequirePermission('student.manage')
  @NoAudit('Botni bloklaganlar roʻyxati')
  @ApiOperation({ summary: 'T-523: botni bloklagan ota-ona va oʻquvchilar' })
  list(): Promise<BotBlockedList> {
    return this.service.list();
  }
}
