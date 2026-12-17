import { Module } from '@nestjs/common';
import { AttendanceModule } from '../attendance/index.js';
import { BillingModule } from '../billing/index.js';
import { ChatModule } from '../chat/index.js';
import { StudentsModule } from '../students/index.js';
import { TestsModule } from '../tests/index.js';
import { GuardianHomeController } from './guardian-home.controller.js';
import { GuardianHomeService } from './guardian-home.service.js';
import { GuardianTestsController } from './guardian-tests.controller.js';

/** Ota-ona ekranlari uchun yigʻma oʻqish (F8). Oʻz jadvali yoʻq — faqat boshqa modullarning public servislari. */
@Module({
  imports: [StudentsModule, BillingModule, AttendanceModule, TestsModule, ChatModule],
  controllers: [GuardianHomeController, GuardianTestsController],
  providers: [GuardianHomeService],
})
export class GuardianModule {}
