import { Controller, Get, Inject, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ArchiveKind, ArchiveResponse, Permission } from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { ArchiveService } from './archive.service.js';

/** Har tur — oʻz ruxsati (oʻchirish bilan bir xil), shuning uchun alohida yoʻllar. */
function archiveController(kind: ArchiveKind, permission: Permission) {
  @ApiTags('Archive')
  @ApiBearerAuth()
  @Controller(`archive/${kind}`)
  class KindArchiveController {
    constructor(@Inject(ArchiveService) readonly archive: ArchiveService) {}

    @Get()
    @RequirePermission(permission)
    @NoAudit('GET')
    @ApiOperation({ summary: `T-605 Arxiv: ${kind}` })
    list(@CurrentUser() user: RequestUser): Promise<ArchiveResponse> {
      return this.archive.list(kind, user);
    }

    @Post(':id/restore')
    @RequirePermission(permission)
    @NoAudit('ArchiveService ichida')
    @ApiOperation({ summary: `T-605 Arxivdan qaytarish: ${kind}` })
    async restore(
      @Param('id', ParseUUIDPipe) id: string,
      @CurrentUser() user: RequestUser,
      @Req() req: FastifyRequest,
    ): Promise<{ success: true }> {
      await this.archive.restore(kind, id, auditContext(req), user);
      return { success: true };
    }
  }
  Object.defineProperty(KindArchiveController, 'name', { value: `ArchiveController_${kind}` });
  return KindArchiveController;
}

export const ARCHIVE_CONTROLLERS = [
  archiveController('expense', 'expense.manage'),
  archiveController('contract', 'payroll.manage'),
  archiveController('oral_check', 'grade.write'),
  archiveController('payment_card', 'settings.manage'),
  archiveController('enrollment', 'student.manage'),
];
