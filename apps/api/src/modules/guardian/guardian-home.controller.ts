import { GuardianHomeQuery, type GuardianHome } from '@lg/contracts';
import { Controller, Get, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodQuery } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { GuardianHomeService } from './guardian-home.service.js';

@ApiTags('Guardian')
@ApiBearerAuth()
@Controller('guardian')
export class GuardianHomeController {
  constructor(@Inject(GuardianHomeService) private readonly service: GuardianHomeService) {}

  @Get('home')
  @RequirePermission('results.view')
  @NoAudit('GET query')
  @ApiOperation({ summary: 'T-260 MG-01: Diqqat kartasi va oxirgi test (bitta soʻrov)' })
  home(
    @CurrentUser() user: RequestUser,
    @ZodQuery(GuardianHomeQuery) q: GuardianHomeQuery,
  ): Promise<GuardianHome> {
    return this.service.home(user, q.studentId);
  }
}
