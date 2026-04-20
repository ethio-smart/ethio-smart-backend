import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { NotificationsService } from './notifications.service';
import {
  RegisterDeviceTokenDto,
  SendNotificationDto,
} from './dto/notification.dto'; 

@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
  ) {}

  
  @Post('device-tokens')
  @UseGuards(JwtAuthGuard)
  registerDeviceToken(
    @Req() req,
    @Body() body: RegisterDeviceTokenDto,
  ) {
    return this.notificationsService.registerDeviceToken({
      userId: req.user.userId,
      token: body.token,
      platform: body.platform,
    });
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMyNotifications(@Req() req) {
    return this.notificationsService.getNotificationsForUser(req.user.userId);
  }

  // Send notification
  @Post()
  @UseGuards(JwtAuthGuard)
  sendNotification(@Body() body: SendNotificationDto) {
    return this.notificationsService.enqueueNotification(body);
  }
}