import { GuardianHomeQuery, type GuardianTestResult } from '@lg/contracts';
import { Controller, ForbiddenException, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodQuery } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { ChildTestsService } from '../tests/index.js';

@ApiTags('Guardian')
@ApiBearerAuth()
@Controller('guardian/tests')
export class GuardianTestsController {
  constructor(@Inject(ChildTestsService) private readonly tests: ChildTestsService) {}

  @Get(':testId')
  @RequirePermission('results.view')
  @NoAudit('GET query')
  @ApiOperation({ summary: 'T-261 MG-03: farzandning onlayn test natijasi (oʻrin yoʻq, Q-42)' })
  detail(
    @CurrentUser() user: RequestUser,
    @Param('testId', ParseUUIDPipe) testId: string,
    @ZodQuery(GuardianHomeQuery) q: GuardianHomeQuery,
  ): Promise<GuardianTestResult> {
    // Oʻquvchi oʻz natijasini M-STU-08 da koʻradi (`tests/:id/attempt`).
    if (user.role === 'student') throw new ForbiddenException({ code: 'FORBIDDEN' });
    return this.tests.detail(user, q.studentId, testId);
  }
}
