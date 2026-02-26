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
    // Persist the notification record as unread
    await this.prisma.notification.create({
      data: {
        userId: payload.userId,
        type: payload.type,
        message: payload.message,
      },
    });

    await this.queue.add('send-notification', payload, {
      removeOnComplete: 1000,
      removeOnFail: 1000,
    });
  }
}


