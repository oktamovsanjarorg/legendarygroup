import { Module } from '@nestjs/common';
import { AuditModule } from '../../common/audit/audit.module.js';
import { DbModule } from '../../common/db/db.module.js';
import { OrgModule } from '../org/index.js';
import { OralController } from './oral.controller.js';
import { OralRepository } from './oral.repository.js';
import { OralService } from './oral.service.js';

@Module({
  imports: [DbModule, AuditModule, OrgModule],
  controllers: [OralController],
  providers: [OralRepository, OralService],
  exports: [OralService],
})
export class OralModule {}
