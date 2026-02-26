import { Body, Controller, Post } from '@nestjs/common';
import {
  DevicePlatform,
  NotificationType,
} from '@prisma/client';
import {
  NotificationsService,
  RegisterDeviceTokenDto,
  EnqueueNotificationPayload,
} from './notifications.service';

class RegisterDeviceTokenBodyDto implements RegisterDeviceTokenDto {
  userId: string;
  token: string;
  platform: DevicePlatform;
}

class SendNotificationBodyDto
  implements Omit<EnqueueNotificationPayload, 'type'>
{
  userId: string;
  title: string;
  message: string;
  data?: Record<string, string>;
  type: NotificationType;
}

@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
  ) {}

  @Post('device-tokens')
  registerDeviceToken(@Body() body: RegisterDeviceTokenBodyDto) {
    return this.notificationsService.registerDeviceToken(body);
  }

  @Post()
  sendNotification(@Body() body: SendNotificationBodyDto) {
    return this.notificationsService.enqueueNotification(body);
  }
}


