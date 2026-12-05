import {
  DEFAULT_BRANCH_ID,
  LinkUtestTestRequest,
  type LinkUtestTestResponse,
  type UtestSyncResult,
} from '@lg/contracts';
import { Controller, Inject, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { NoAudit } from '../../../common/audit/audit.decorator.js';
import { auditContext } from '../../../common/audit/request-context.js';
import { RequirePermission } from '../../../common/decorators/access.decorators.js';
import { ZodBody } from '../../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../../auth/index.js';
import { UtestLinkService } from './utest-link.service.js';

/** ADR 0010: utest testini ulash va natijalarni yangilash (T-197). */
@ApiTags('Tests')
@ApiBearerAuth()
@Controller('tests')
export class UtestController {
  constructor(@Inject(UtestLinkService) private readonly service: UtestLinkService) {}

  @Post('utest')
  @RequirePermission('test.manage')
  @NoAudit('service ichida: test.utest_link (+ test.utest_sync)')
  @ApiOperation({ summary: 'utest testini guruhga ulash (ADR 0010)' })
  async link(
    @CurrentUser() actor: RequestUser,
    @ZodBody(LinkUtestTestRequest) body: LinkUtestTestRequest,
    @Req() req: FastifyRequest,
  ): Promise<LinkUtestTestResponse> {
    return this.service.link(actor, DEFAULT_BRANCH_ID, body, auditContext(req));
  }

  @Post(':id/utest-sync')
  @RequirePermission('test.manage')
  @NoAudit('service ichida: test.utest_sync (faqat oʻzgarish boʻlsa)')
  @ApiOperation({ summary: 'utest natijalarini yangilash (ADR 0010)' })
  async sync(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: FastifyRequest,
  ): Promise<UtestSyncResult> {
    return this.service.sync(actor, id, auditContext(req));
  }
}
