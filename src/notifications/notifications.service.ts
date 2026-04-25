import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Queue } from 'bullmq';
import { NotificationType, DevicePlatform } from '@prisma/client';

type NotificationDataValue = string | number | boolean;

export interface EnqueueNotificationPayload {
  notificationId?: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  data?: Record<string, NotificationDataValue>;
}

export interface RegisterDeviceTokenPayload {
  userId: string;
  token: string;
  platform: DevicePlatform;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject('NOTIFICATIONS_QUEUE')
    private readonly queue: Queue,
  ) {}

  async registerDeviceToken(dto: RegisterDeviceTokenPayload) {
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

  async getNotificationsForUser(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async enqueueNotification(payload: EnqueueNotificationPayload) {
    try {
      this.logger.log(`Enqueue notification for user ${payload.userId}`);
      const serializedData = payload.data
        ? Object.fromEntries(
            Object.entries(payload.data).map(([key, value]) => [key, String(value)]),
          )
        : undefined;

      const notification = await this.prisma.notification.create({
        data: {
          userId: payload.userId,
          type: payload.type,
          title: payload.title,
          message: payload.message,
          entityType: payload.entityType,
          entityId: payload.entityId,
          data: payload.data,
        },
      });

      const job = await this.queue.add('send-notification', {
        notificationId: notification.id,
        userId: payload.userId,
        type: payload.type,
        title: payload.title,
        message: payload.message,
        entityType: payload.entityType,
        entityId: payload.entityId,
        data: serializedData,
      });

      return job;
    } catch (error) {
      this.logger.error('Failed to enqueue notification', error.stack);
      throw error;
    }
  }
}