import { Controller, Get, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  GroupPaymentsQuery,
  type GroupPaymentsQueryInput,
  type GroupPaymentsResponse,
  type StudentBalanceItem,
  StudentBalancesQuery,
  type StudentBalancesQueryInput,
} from '@lg/contracts';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodQuery } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { GroupPaymentsService } from './group-payments.service.js';
import { StudentBalancesService } from './student-balances.service.js';

@ApiTags('Billing')
@ApiBearerAuth()
@Controller('billing')
export class GroupPaymentsController {
  constructor(
    @Inject(GroupPaymentsService) private readonly svc: GroupPaymentsService,
    @Inject(StudentBalancesService) private readonly balances: StudentBalancesService,
  ) {}

  @Get('balances')
  @RequirePermission('billing.view')
  @NoAudit('GET — yozuv yoʻq')
  @ApiOperation({ summary: 'T-527: roʻyxat sahifasi uchun oʻquvchilar balansi (≤ 100)' })
  async studentBalances(
    @CurrentUser() user: RequestUser,
    @ZodQuery(StudentBalancesQuery) q: StudentBalancesQueryInput,
  ): Promise<{ items: StudentBalanceItem[] }> {
    return { items: await this.balances.list(user, q.ids) };
  }

  @Get('group-payments')
  @RequirePermission('billing.view')
  @NoAudit('GET — yozuv yoʻq')
  @ApiOperation({ summary: 'T-225: guruh + oy — kim toʻlagan, kim qarzdor (Sherzod modeli)' })
  list(
    @CurrentUser() user: RequestUser,
    @ZodQuery(GroupPaymentsQuery) q: GroupPaymentsQueryInput,
  ): Promise<GroupPaymentsResponse> {
    return this.svc.list(user, q);
  }
}
