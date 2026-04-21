import { Module } from '@nestjs/common';
import { TaskCompletionsController } from './task-completions.controller';
import { TaskCompletionsService } from './task-completions.service';

@Module({
  controllers: [TaskCompletionsController],
  providers: [TaskCompletionsService],
})
export class TaskCompletionsModule {}
