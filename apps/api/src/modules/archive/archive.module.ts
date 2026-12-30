import { Global, Module } from '@nestjs/common';
import { DbModule } from '../../common/db/db.module.js';
import { ARCHIVE_CONTROLLERS } from './archive.controller.js';
import { ArchiveService } from './archive.service.js';

@Global()
@Module({
  imports: [DbModule],
  controllers: ARCHIVE_CONTROLLERS,
  providers: [ArchiveService],
  exports: [ArchiveService],
})
export class ArchiveModule {}
