import { Module } from '@nestjs/common';
import { AuditModule } from '../../common/audit/audit.module.js';
import { DbModule } from '../../common/db/db.module.js';
import { FilesModule } from '../files/index.js';
import { CardArchive } from './card.archive.js';
import { SettingsController } from './settings.controller.js';
import { SettingsRepository } from './settings.repository.js';
import { SettingsService } from './settings.service.js';

@Module({
  imports: [DbModule, AuditModule, FilesModule],
  controllers: [SettingsController],
  providers: [CardArchive, SettingsRepository, SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
