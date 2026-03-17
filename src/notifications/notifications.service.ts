import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Queue } from 'bullmq';
import { NotificationType, DevicePlatform } from '@prisma/client';

export interface EnqueueNotificationPayload {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, string>;
}

export interface RegisterDeviceTokenDto {
  userId: string;
  token: string;
  platform: DevicePlatform;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject('NOTIFICATIONS_QUEUE')
    private readonly queue: Queue<EnqueueNotificationPayload>,
  ) {}

  async registerDeviceToken(dto: RegisterDeviceTokenDto) {
    return this.prisma.deviceToken.upsert({
      where: { token: dto.token },
      update: {
        platform: dto.platform,
        userId: dto.userId,
      },
      create: {
        token: dto.token,
        platform: dto.platform,
        userId: dto.userId,
      },
    });
  }

 async enqueueNotification(payload: EnqueueNotificationPayload) {
  console.log('[Notification] enqueue start', payload);

  console.log('[Notification] saving notification to DB');

  const notification = await this.prisma.notification.create({
    data: {
      userId: payload.userId,
      type: payload.type,
      message: payload.message,
    },
  });

  console.log('[Notification] notification saved', notification.id);

  console.log('[Notification] adding job to queue');

  const job = await this.queue.add('send-notification', payload, {
    removeOnComplete: 1000,
    removeOnFail: 1000,
  });

  console.log('[Notification] job added to queue', job.id);

  return job;
}

}


