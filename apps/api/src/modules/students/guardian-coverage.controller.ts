import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { GuardianCoverage, ParentConnectStudent } from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { GuardianCoverageService } from './guardian-coverage.service.js';
import { StudentScopeService } from './student-scope.service.js';

/** F-01 (Q-9 a): «Ota-onasi botda yoʻq» sahifasi — markaz xodimi uchun. */
@ApiTags('Students')
@ApiBearerAuth()
@Controller()
export class GuardianCoverageController {
  constructor(
    @Inject(GuardianCoverageService) private readonly coverage: GuardianCoverageService,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  @Get('students/guardian-coverage')
  @RequirePermission('student.manage')
  @ApiOperation({ summary: "Ota-onasi botda yo'q o'quvchilar soni (F-01)" })
  get(@CurrentUser() user: RequestUser): Promise<GuardianCoverage> {
    this.scope.assertUnrestricted(user);
    return this.coverage.coverage(user);
  }

  @Post('students/guardian-coverage/remind')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('student.manage')
  @NoAudit('Ichida yoziladi — nechta yuborilgani bilan')
  @ApiOperation({ summary: "Botdagi o'quvchilardan ota-onasini ulashni so'rash (3 kunda bir)" })
  async remind(
    @CurrentUser() user: RequestUser,
    @Req() req: FastifyRequest,
  ): Promise<{ count: number }> {
    this.scope.assertUnrestricted(user);
    const count = await this.coverage.remind(user);
    await this.audit.record(auditContext(req), {
      action: 'parent_invite.reminded',
      entity: 'student',
      entityId: null,
      after: { count },
    });
    return { count };
  }

  @Get('groups/:groupId/parent-connect')
  @RequirePermission('student.manage')
  @ApiOperation({ summary: 'Guruhda kim botga kirgan, kimning ota-onasi ulangan (F-01)' })
  students(
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<ParentConnectStudent[]> {
    this.scope.assertUnrestricted(user);
    return this.coverage.groupStudents(groupId);
  }
}
