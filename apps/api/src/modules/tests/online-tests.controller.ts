import {
  type AnswerKeyView,
  CreateOnlineTestRequest,
  DEFAULT_BRANCH_ID,
  type OnlineTestView,
  SetAnswerKeyRequest,
  UpdateOnlineTestRequest,
} from '@lg/contracts';
import {
  Controller,
  Get,
  Inject,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { Audit, NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { OnlineTestsService } from './online-tests.service.js';

/** T-272 (FR-TST-1): onlayn test — ustoz tomoni. Hammasi `test.manage` va guruh doirasi. */
@ApiTags('Tests')
@ApiBearerAuth()
@Controller('tests')
export class OnlineTestsController {
  constructor(@Inject(OnlineTestsService) private readonly service: OnlineTestsService) {}

  @Post('online')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.online.create', entity: 'test' })
  @ApiOperation({ summary: 'FR-TST-1 Onlayn test yaratish' })
  async create(
    @CurrentUser() actor: RequestUser,
    @ZodBody(CreateOnlineTestRequest) req: CreateOnlineTestRequest,
  ): Promise<OnlineTestView> {
    return this.service.create(actor, DEFAULT_BRANCH_ID, req);
  }

  @Get(':id/online')
  @RequirePermission('test.manage')
  @ApiOperation({ summary: 'FR-TST-1 Onlayn test (kalitsiz)' })
  async get(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OnlineTestView> {
    return this.service.get(actor, id);
  }

  @Patch(':id/online')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.online.update', entity: 'test' })
  @ApiOperation({ summary: 'FR-TST-1 Onlayn test sozlamalari, boʻlimlar, fayl' })
  async update(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(UpdateOnlineTestRequest) req: UpdateOnlineTestRequest,
  ): Promise<OnlineTestView> {
    return this.service.update(actor, id, req);
  }

  @Put(':id/key')
  @RequirePermission('test.manage')
  @NoAudit('OnlineTestsService ichida audit yoziladi (kalitning oʻzisiz)')
  @ApiOperation({ summary: 'FR-TST-1, BR-44 Kalitni kiritish' })
  async setKey(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: FastifyRequest,
    @ZodBody(SetAnswerKeyRequest) req: SetAnswerKeyRequest,
  ): Promise<OnlineTestView> {
    return this.service.setKey(actor, id, req, auditContext(httpReq));
  }

  @Post(':id/questions/:q/void')
  @RequirePermission('test.manage')
  @NoAudit('OnlineTestsService ichida audit yoziladi (oldingi kalit bilan)')
  @ApiOperation({
    summary: 'T-277, BR-42 Savolni bekor qilish — hammaga toʻliq ball, qayta baholash',
  })
  async voidQuestion(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('q', ParseIntPipe) q: number,
    @Req() httpReq: FastifyRequest,
  ): Promise<OnlineTestView> {
    return this.service.voidQuestion(actor, id, q, auditContext(httpReq));
  }

  @Get(':id/key')
  @RequirePermission('test.manage')
  @ApiOperation({ summary: 'ADR 0013 Kalit — faqat xodimga' })
  async getKey(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AnswerKeyView> {
    return this.service.getKey(actor, id);
  }

  @Post(':id/open')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.online.open', entity: 'test' })
  @ApiOperation({ summary: 'FR-TST-1 Testni ochish (kalit toʻliq boʻlsa)' })
  async open(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OnlineTestView> {
    return this.service.open(actor, id);
  }

  @Post(':id/close')
  @RequirePermission('test.manage')
  @Audit({ action: 'test.online.close', entity: 'test' })
  @ApiOperation({ summary: 'FR-TST-1 Testni yopish' })
  async close(
    @CurrentUser() actor: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OnlineTestView> {
    return this.service.close(actor, id);
  }
}
