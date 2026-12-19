import { Module } from '@nestjs/common';
import { BotBlocksController } from './bot-blocks.controller.js';
import { BotBlocksInternalController } from './bot-blocks-internal.controller.js';
import { BotBlocksRepository } from './bot-blocks.repository.js';
import { BotBlocksService } from './bot-blocks.service.js';

@Module({
  controllers: [BotBlocksController, BotBlocksInternalController],
  providers: [BotBlocksRepository, BotBlocksService],
  exports: [BotBlocksService],
})
export class BotBlocksModule {}
