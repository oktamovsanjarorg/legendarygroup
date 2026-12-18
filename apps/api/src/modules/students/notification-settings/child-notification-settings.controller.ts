import { Controller, Get, Inject, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type ChildNotificationSettings,
  type UpdateChildNotificationSettingsRequest,
  UpdateChildNotificationSettingsRequestSchema,
} from '@lg/contracts';
import { Audit, NoAudit } from '../../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../../common/decorators/access.decorators.js';
import { ZodBody } from '../../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../../auth/index.js';
import { GuardianNotificationSettingsService } from './child-notification-settings.service.js';

/** T-266 (C-04): ota-ona sozlamalari — farzand boʻyicha xabarlar va haftalik hisobot kuni. */
@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('guardian/notification-settings')
export class GuardianNotificationSettingsController {
  constructor(
    @Inject(GuardianNotificationSettingsService)
    private readonly service: GuardianNotificationSettingsService,
  ) {}

  @Get()
  @RequirePermission('student.view')
  @NoAudit('Ota-ona xabar sozlamalari')
  @ApiOperation({ summary: 'T-266: farzand boʻyicha xabar turlari va haftalik hisobot kuni' })
  async get(@CurrentUser() actor: RequestUser): Promise<ChildNotificationSettings> {
    return this.service.get(actor);
  }

  @Patch()
  @RequirePermission('student.view')
  @Audit({ action: 'child_notification_settings.update', entity: 'notification_settings' })
  @ApiOperation({ summary: 'T-266: farzand boʻyicha xabarlarni yoqish/oʻchirish, hisobot kuni' })
  async update(
    @CurrentUser() actor: RequestUser,
    @ZodBody(UpdateChildNotificationSettingsRequestSchema)
    body: UpdateChildNotificationSettingsRequest,
  ): Promise<ChildNotificationSettings> {
    return this.service.update(actor, body);
  }
}
