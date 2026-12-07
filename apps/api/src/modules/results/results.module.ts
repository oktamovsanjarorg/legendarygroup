import { Module } from '@nestjs/common';
import { DbModule } from '../../common/db/db.module.js';
import { OrgModule } from '../org/index.js';
import { StudentsModule } from '../students/index.js';
import { ResultsDetailRepository } from './results-detail.repository.js';
import { ResultsController } from './results.controller.js';
import { ResultsRepository } from './results.repository.js';
import { ResultsService } from './results.service.js';

/** «Natijalar» hisobotlari (T-211…T-214). */
@Module({
  imports: [DbModule, OrgModule, StudentsModule],
  controllers: [ResultsController],
  providers: [ResultsRepository, ResultsDetailRepository, ResultsService],
  exports: [ResultsService],
})
export class ResultsModule {}
