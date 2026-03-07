import { Body, Controller,Get, Param, Patch, Post ,Request ,UseGuards,} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateTaskerDto } from './dto/create-tasker.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('taskers')
  getAllTaskers() {
    return this.usersService.getAllTaskers();
  }

    @Get('taskers/pending')
  getAllPendingTaskers() {
    return this.usersService.getAllPendingTaskers();
  }

@Get('me')
@UseGuards(JwtAuthGuard)
getMe(@Request() req) {
  console.log(req.user);
   
  return this.usersService.getProfile(req.user.userId);
}

  // Create Tasker profile
  @Post(':userId/tasker')
  createTasker(
    @Param('userId') userId: string,
    @Body() dto: CreateTaskerDto,
  ) {
    return this.usersService.createTasker(userId, dto);
  }

  // Verify Tasker (admin action)
  @Patch('tasker/:taskerId/verify')
  verifyTasker(@Param('taskerId') taskerId: string) {
    return this.usersService.verifyTasker(taskerId);
  }
}
