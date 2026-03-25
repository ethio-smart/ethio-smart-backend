import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards, Request, Req } from '@nestjs/common';
import { ServicesService } from './services.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';

@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  createService(
    @Request() req,
    @Body() dto: CreateServiceDto,
  ) {
    return this.servicesService.createService(req.user.userId, dto);
  }

  @Get()
  getAllServices(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.servicesService.getAllServices(
      page ? Number(page) : 1,
      limit ? Number(limit) : 10,
    );
  }

  @Get('tasker')
  @UseGuards(JwtAuthGuard)
  getServicesByTasker(@Req() req) {
    const userId = req.user.userId;
    return this.servicesService.getServicesByTasker(userId);
  }


  @Patch(':serviceId')
  updateService(
    @Param('serviceId') serviceId: string,
    @Body() dto: UpdateServiceDto,
  ) {
    return this.servicesService.updateService(serviceId, dto);
  }

  @Patch(':serviceId/deactivate')
  deactivateService(@Param('serviceId') serviceId: string) {
    return this.servicesService.deactivateService(serviceId);
  }
    @Patch(':serviceId/activate')
  activateService(@Param('serviceId') serviceId: string) {
    return this.servicesService.activateService(serviceId);
  }
}
