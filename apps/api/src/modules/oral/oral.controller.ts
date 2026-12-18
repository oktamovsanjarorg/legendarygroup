import {
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreateOralCheckRequest,
  type CreateOralCheckInput,
  type OralCheckDetail,
  OralChecksQuery,
  type OralChecksQueryInput,
  type OralChecksResponse,
  OralRosterQuery,
  type OralRosterQueryInput,
  UpdateOralCheckRequest,
  type UpdateOralCheckInput,
} from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody, ZodQuery } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { OralService } from './oral.service.js';

/** T-319 «Savol-javob» (BR-48): ustoz mavzu yozadi va «Oʻtdi / Oʻtmadi» belgilaydi. */
@ApiTags('Oral checks')
@ApiBearerAuth()
@Controller('oral-checks')
export class OralController {
  constructor(@Inject(OralService) private readonly oral: OralService) {}

  @Get()
  @RequirePermission('grade.write')
  @NoAudit('GET query')
  @ApiOperation({ summary: 'T-319 Guruh savol-javoblari roʻyxati' })
  list(
    @CurrentUser() user: RequestUser,
    @ZodQuery(OralChecksQuery) q: OralChecksQueryInput,
  ): Promise<OralChecksResponse> {
    return this.oral.list(user, q.groupId);
  }

  @Get('roster')
  @RequirePermission('grade.write')
  @NoAudit('GET query')
  @ApiOperation({ summary: 'T-319 Yangi savol-javob uchun sanadagi guruh roʻyxati' })
  roster(@CurrentUser() user: RequestUser, @ZodQuery(OralRosterQuery) q: OralRosterQueryInput) {
    return this.oral.roster(user, q.groupId, q.date);
  }

  @Get(':id')
  @RequirePermission('grade.write')
  @NoAudit('GET query')
  @ApiOperation({ summary: 'T-319 Savol-javob: mavzu, roʻyxat va belgilar' })
  get(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OralCheckDetail> {
    return this.oral.get(user, id);
  }

  @Post()
  @RequirePermission('grade.write')
  @NoAudit('OralService ichida — belgilar bilan bitta tranzaksiyada')
  @ApiOperation({ summary: 'T-319, BR-48 Savol-javob yaratish (mavzu, sana, belgilar)' })
  create(
    @CurrentUser() user: RequestUser,
    @ZodBody(CreateOralCheckRequest) body: CreateOralCheckInput,
    @Req() req: FastifyRequest,
  ): Promise<OralCheckDetail> {
    return this.oral.create(user, body, auditContext(req));
  }

  @Put(':id')
  @RequirePermission('grade.write')
  @NoAudit('OralService ichida (oldin/keyin holati bilan)')
  @ApiOperation({ summary: 'T-319, BR-48 Savol-javobni tahrirlash (belgilar toʻliq almashadi)' })
  update(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(UpdateOralCheckRequest) body: UpdateOralCheckInput,
    @Req() req: FastifyRequest,
  ): Promise<OralCheckDetail> {
    return this.oral.update(user, id, body, auditContext(req));
  }

  @Delete(':id')
  @RequirePermission('grade.write')
  @NoAudit('OralService ichida (oldin holati bilan)')
  @ApiOperation({ summary: 'T-319, BR-48 Savol-javobni oʻchirish' })
  async remove(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: FastifyRequest,
  ): Promise<{ success: true }> {
    await this.oral.remove(user, id, auditContext(req));
    return { success: true };
  }
}
