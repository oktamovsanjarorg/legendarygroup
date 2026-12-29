import { Module } from '@nestjs/common';
import { AuditModule } from '../../common/audit/audit.module.js';
import { DbModule } from '../../common/db/db.module.js';
import { OralModule } from '../oral/index.js';
import { OrgModule } from '../org/index.js';
import { OutboxModule } from '../outbox/index.js';
import { StudentsModule } from '../students/index.js';
import { TelegramModule } from '../telegram/index.js';
import { GradesController } from './grades.controller.js';
import { GradingConfigService } from './grading-config.service.js';
import { GradesRepository } from './grades.repository.js';
import { GradesService } from './grades.service.js';
import { ProgressRepository } from './progress.repository.js';
import { ProgressService } from './progress.service.js';

@Module({
  imports: [
    DbModule,
    AuditModule,
    OrgModule,
    OralModule,
    OutboxModule,
    StudentsModule,
    TelegramModule,
  ],
  controllers: [GradesController],
  providers: [
    GradesRepository,
    GradesService,
    GradingConfigService,
    ProgressRepository,
    ProgressService,
  ],
  exports: [GradesService, GradesRepository, ProgressService, ProgressRepository],
})
export class GradesModule {}
