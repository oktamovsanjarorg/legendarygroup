import { Global, Module } from '@nestjs/common';
import { TelegramFilesService } from './telegram-files.service.js';
import { TelegramOutbox } from './telegram-outbox.service.js';

@Global()
@Module({
  providers: [TelegramOutbox, TelegramFilesService],
  exports: [TelegramOutbox, TelegramFilesService],
})
export class TelegramModule {}
