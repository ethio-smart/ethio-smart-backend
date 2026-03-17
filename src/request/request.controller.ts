import { Body, Controller, Get, Patch, Post, Query, Param, Req, UseGuards } from '@nestjs/common';
import { RequestService } from './request.service';
import { CreateRequestDto } from './dto/create-request.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';

@Controller('requests')
  

export class RequestController {
  constructor(private readonly requestService: RequestService) {}
  @Post()
  @UseGuards(JwtAuthGuard)
  createRequest(@Req() req, @Body() dto: CreateRequestDto) {
    // Use sub from JWT payload if you follow default Passport JWT strategy
    const userId = req.user.userId;
    return this.requestService.createRequest(userId, dto);
  }

  @Get()
  browse(
    @Query('status') status?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED',
    @Query('categoryId') categoryId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.requestService.browse({
      status,
      categoryId,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
    });
  }
    @Get('me')
    @UseGuards(JwtAuthGuard)
  getMyRequests(@Req() req) {
  
    return this.requestService.browse({
      userId: req.user.userId,
      page: 1,
      limit: 10,
    });
  }
  
  @Get('tasker/incoming')
@UseGuards(JwtAuthGuard)
getIncomingRequests(@Req() req) {
  return this.requestService.getIncomingRequests(req.user.userId);
}


  @Patch(':id/cancel')
  cancel(@Req() req, @Param('id') id: string) {
    return this.requestService.cancel(req.user.id, id);
  }
}
