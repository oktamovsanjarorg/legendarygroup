import { Module } from '@nestjs/common';
import { ClockModule } from '../../common/clock/clock.module.js';
import { ResultsModule } from '../results/index.js';
import { TestsModule } from '../tests/index.js';
import { InternalTestExcelController } from './internal-test-excel.controller.js';
import { TestExcelBotService } from './test-excel-bot.service.js';

/** T-584: Excel fayldan test natijasi — bot tomoni. Oʻqish va saqlash — `tests/excel`. */
@Module({
  imports: [ClockModule, ResultsModule, TestsModule],
  controllers: [InternalTestExcelController],
  providers: [TestExcelBotService],
})
export class TestExcelModule {}
