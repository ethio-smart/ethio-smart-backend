import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateTaskCompletionDto } from './dto/create-task-completion.dto';
import { UpdateTaskCompletionStatusDto } from './dto/update-task-completion-status.dto';
import { TaskCompletionsService } from './task-completions.service';

@Controller('task-completions')
export class TaskCompletionsController {
  constructor(
    private readonly taskCompletionsService: TaskCompletionsService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  createTaskCompletion(@Req() req, @Body() dto: CreateTaskCompletionDto) {
    const userId = req.user.userId;
    return this.taskCompletionsService.createTaskCompletion(userId, dto);
  }

  // @Get('category/:bookingId')
  // @UseGuards(JwtAuthGuard)
  // getFormContext(@Req() req, @Param('bookingId') bookingId: string) {
  //   const userId = req.user.userId;
  //   return this.taskCompletionsService.getFormContext(userId, bookingId);
  // }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  updateStatus(
    @Req() req,
    @Param('id') id: string,
    @Body() dto: UpdateTaskCompletionStatusDto,
  ) {
    const userId = req.user.userId;
    return this.taskCompletionsService.updateStatus(
      userId,
      id,
      dto.status,
    );
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMyTaskCompletions(@Req() req) {
    const userId = req.user.userId;
    return this.taskCompletionsService.getTaskCompletionsForUser(userId);
  }

  @Get('tasker/me')
  @UseGuards(JwtAuthGuard)
  getMyTaskerCompletions(@Req() req) {
    const taskerId = req.user.taskerId;
    return this.taskCompletionsService.getTaskCompletionsForTasker(taskerId);
  }
}
