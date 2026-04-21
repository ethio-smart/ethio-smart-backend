import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { AnalyticsService } from './analytics.service';

@Controller('admin/analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overview')
  getOverview() {
    return this.analyticsService.getOverview();
  }

  @Get('weekly')
  getCurrentWeek() {
    return this.analyticsService.getCurrentWeekMetrics();
  }

  @Get('monthly')
  getCurrentMonth() {
    return this.analyticsService.getCurrentMonthMetrics();
  }

  @Get('weekly/series')
  getWeeklySeries(
    @Query('weeks', new DefaultValuePipe(8), ParseIntPipe) weeks: number,
  ) {
    return this.analyticsService.getWeeklySeries(weeks);
  }

  @Get('monthly/series')
  getMonthlySeries(
    @Query('months', new DefaultValuePipe(6), ParseIntPipe) months: number,
  ) {
    return this.analyticsService.getMonthlySeries(months);
  }
}
