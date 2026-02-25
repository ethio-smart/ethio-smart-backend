import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ServicesService } from './services.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  // Create service for a tasker
  @Post(':taskerId')
  createService(
    @Param('taskerId') taskerId: string,
    @Body() dto: CreateServiceDto,
  ) {
    return this.servicesService.createService(taskerId, dto);
  }

  // Get all services (paginated)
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

  // Get services by tasker
  @Get('tasker/:taskerId')
  getServicesByTasker(@Param('taskerId') taskerId: string) {
    return this.servicesService.getServicesByTasker(taskerId);
  }

  // Update service
  @Patch(':serviceId')
  updateService(
    @Param('serviceId') serviceId: string,
    @Body() dto: UpdateServiceDto,
  ) {
    return this.servicesService.updateService(serviceId, dto);
  }

  // Deactivate service
  @Patch(':serviceId/deactivate')
  deactivateService(@Param('serviceId') serviceId: string) {
    return this.servicesService.deactivateService(serviceId);
  }
}
