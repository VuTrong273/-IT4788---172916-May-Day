import { Module } from '@nestjs/common';
import { RedFlagController } from './red-flag.controller.js';
import { RedFlagService } from './red-flag.service.js';

@Module({
  controllers: [RedFlagController],
  providers: [RedFlagService],
})
export class RedFlagModule {}
