import {
  Controller,
  Get,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { GuardianCoverage } from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import { uuidv7 } from 'uuidv7';
import { Audit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { AppException } from '../../common/errors/app.exception.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { FilesService } from '../files/index.js';
import { NotificationsService } from '../notifications/index.js';
import { GuardianCoverageService } from './guardian-coverage.service.js';
import { GuardianSheetService } from './guardian-sheet.service.js';
import { StudentScopeService } from './student-scope.service.js';

/** F-01 (Q-9 a): «Ota-onasiz oʻquvchilar» sahifasi va guruh QR varaqi — markaz xodimi uchun. */
@ApiTags('Students')
@ApiBearerAuth()
@Controller()
export class GuardianCoverageController {
  constructor(
    @Inject(GuardianCoverageService) private readonly coverage: GuardianCoverageService,
    @Inject(GuardianSheetService) private readonly sheet: GuardianSheetService,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(FilesService) private readonly files: FilesService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  @Get('students/guardian-coverage')
  @RequirePermission('student.manage')
  @ApiOperation({ summary: "Ota-onasi botda yo'q o'quvchilar soni — guruhlar bo'yicha (F-01)" })
  get(@CurrentUser() user: RequestUser): Promise<GuardianCoverage> {
    this.scope.assertUnrestricted(user);
    return this.coverage.coverage(user);
  }

  @Post('groups/:groupId/guardian-sheet/send')
  @RequirePermission('student.manage')
  @Audit({ action: 'guardian_sheet.send', entity: 'group' })
  @ApiOperation({ summary: "Guruh QR varaqi (PDF) — so'ragan xodimning bot chatiga (F-01)" })
  async send(
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ): Promise<{ status: 'queued'; count: number }> {
    this.scope.assertUnrestricted(user);
    if (!(await this.notifications.hasTelegram(user.id)))
      throw new AppException(HttpStatus.CONFLICT, 'NO_TELEGRAM');
    const ctx = auditContext(req);
    const built = await this.sheet.build(ctx, user, groupId);
    if (!built) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    const stored = await this.files.ingest(
      built.pdf,
      { purpose: 'report_export', declaredMime: 'application/pdf', uploadedBy: user.id },
      ctx,
    );
    await this.notifications.notify({
      userId: user.id,
      type: 'report_file',
      dedupeKey: `guardian-sheet-${uuidv7()}`,
      payload: {
        title: `QR varaq: ${built.groupName}`,
        body: '',
        fileId: stored.id,
        fileName: 'ota-onalarni-ulash.pdf',
        fileType: 'document',
      },
    });
    return { status: 'queued', count: built.count };
  }
}
