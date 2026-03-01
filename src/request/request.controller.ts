import { Body, Controller, Get, Patch, Post, Query, Param, Req } from '@nestjs/common';
import { RequestService } from './request.service';
import { CreateRequestDto } from './dto/create-request.dto';

@Controller('requests')
export class RequestController {
  constructor(private readonly requestService: RequestService) {}

  @Post()
  create(@Req() req, @Body() dto: CreateRequestDto) {
    return this.requestService.create(req.user.id, dto);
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

  @Patch(':id/cancel')
  cancel(@Req() req, @Param('id') id: string) {
    return this.requestService.cancel(req.user.id, id);
  }
}
