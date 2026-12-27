import {
  type AttemptView,
  type MyOnlineTestItem,
  SaveAttemptRequest,
  type SaveAttemptResponse,
  SubmitAttemptRequest,
} from '@lg/contracts';
import {
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { Audit, NoAudit } from '../../common/audit/audit.decorator.js';
import { auditContext } from '../../common/audit/request-context.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodBody } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { ScoreLock } from '../rbac/index.js';
import { AttemptsService } from './attempts.service.js';
import { MyTestsService } from './my-tests.service.js';

/**
 * T-273 (FR-TST-3, BR-45): o'quvchi onlayn testni topshiradi. `results.view` — o'quvchida bor; servis faqat
 * o'quvchi rolini va o'z guruhidagi testni o'tkazadi (boshqa rol — 403, boshqa guruh — 404).
 */
@ApiTags('Tests')
@ApiBearerAuth()
@ScoreLock()
@Controller('tests/:id/attempt')
export class AttemptsController {
  constructor(@Inject(AttemptsService) private readonly service: AttemptsService) {}

  @Post()
  @RequirePermission('results.view')
  @Audit({ action: 'test.attempt.start', entity: 'test' })
  @ApiOperation({ summary: 'BR-45 Urinishni boshlash (bir marta; qayta — mavjudi)' })
  async start(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AttemptView> {
    return this.service.start(user, id);
  }

  @Get()
  @RequirePermission('results.view')
  @ApiOperation({ summary: 'FR-TST-3 Urinish: javoblar, server vaqti, natija' })
  async get(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AttemptView> {
    return this.service.get(user, id);
  }

  @Get('file')
  @RequirePermission('results.view')
  @ApiOperation({ summary: 'T-275 Test savollari fayli (urinish boshlangach), 5 daqiqalik havola' })
  async file(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ url: string; expiresAt: string }> {
    return this.service.fileUrl(user, id);
  }

  @Put('answers')
  @RequirePermission('results.view')
  @NoAudit('Avtosaqlash — har bir necha soniyada; topshirish auditga yoziladi')
  @ApiOperation({ summary: 'FR-TST-3 Avtosaqlash (client_seq idempotent)' })
  async save(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @ZodBody(SaveAttemptRequest) req: SaveAttemptRequest,
  ): Promise<SaveAttemptResponse> {
    return this.service.save(user, id, req);
  }

  @Post('submit')
  @RequirePermission('results.view')
  @NoAudit('AttemptsService ichida, urinish yopilgandagina (qayta bosish auditlanmaydi)')
  @ApiOperation({ summary: 'FR-TST-4 Topshirish va baholash' })
  async submit(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() httpReq: FastifyRequest,
    @ZodBody(SubmitAttemptRequest) req: SubmitAttemptRequest,
  ): Promise<AttemptView> {
    return this.service.submit(user, id, req, auditContext(httpReq));
  }
}

/** T-275 (M-STU-06): o'quvchining onlayn testlari ro'yxati. */
@ApiTags('Tests')
@ApiBearerAuth()
@ScoreLock()
@Controller('tests/online/mine')
export class MyTestsController {
  constructor(@Inject(MyTestsService) private readonly service: MyTestsService) {}

  @Get()
  @RequirePermission('results.view')
  @ApiOperation({ summary: 'FR-TST-3 Mening onlayn testlarim' })
  async list(
    @CurrentUser() user: RequestUser,
    // 40-band: xodimning «Oʻquvchi koʻrinishi» — doira serverda tekshiriladi.
    @Query('studentId', new ParseUUIDPipe({ optional: true })) studentId?: string,
  ): Promise<MyOnlineTestItem[]> {
    return this.service.list(user, studentId);
  }
}
