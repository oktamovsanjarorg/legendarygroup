import { Controller, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { GuardianCoverage, ParentConnectStudent } from '@lg/contracts';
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
  ) {}

  @Get('students/guardian-coverage')
  @RequirePermission('student.manage')
  @ApiOperation({ summary: "Ota-onasi botda yo'q o'quvchilar soni (F-01)" })
  get(@CurrentUser() user: RequestUser): Promise<GuardianCoverage> {
    this.scope.assertUnrestricted(user);
    return this.coverage.coverage(user);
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
