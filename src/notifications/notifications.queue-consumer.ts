import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Worker } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { FcmService } from './fcm.service';
import { EnqueueNotificationPayload } from './notifications.service';

@Injectable()
export class NotificationsQueueConsumer
  implements OnModuleInit, OnModuleDestroy
{
  private worker: Worker<EnqueueNotificationPayload> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcmService: FcmService,
  ) {}

  async onModuleInit() {
    const connection = {
      url: process.env.REDIS_URL,
     // url: process.env.REDIS_URL || 'redis://localhost:6380',
    };

    this.worker = new Worker<EnqueueNotificationPayload>(
      'notifications',
      async (job) => {
        const { userId, title, message, data } = job.data;

        const tokens = await this.prisma.deviceToken.findMany({
          where: { userId },
        });

        await this.fcmService.sendMulticast(
          tokens.map((t) => t.token),
          title,
          message,
          data,
        );
      },
      { connection },
    );
  }

  async onModuleDestroy() {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
  }
}


