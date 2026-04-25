import { Injectable, OnModuleDestroy, OnModuleInit, Logger } from '@nestjs/common';
import { Worker } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { FcmService } from './fcm.service';
import { EnqueueNotificationPayload } from './notifications.service';

@Injectable()
export class NotificationsQueueConsumer
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(NotificationsQueueConsumer.name);
  private worker: Worker<EnqueueNotificationPayload> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcmService: FcmService,
  ) {}

  async onModuleInit() {
    const connection = { url: process.env.REDIS_URL || 'redis://localhost:6379' };

    this.worker = new Worker<EnqueueNotificationPayload>(
      'notifications',
      async (job) => {
        const { userId, title, message, data } = job.data;
        const serializedData = data
          ? Object.fromEntries(
              Object.entries(data).map(([key, value]) => [key, String(value)]),
            )
          : undefined;
        this.logger.log(`[Queue] processing notification job ${job.id} for user ${userId}`);

        // Fetch tokens
        const tokens = await this.prisma.deviceToken.findMany({ where: { userId } });
        if (!tokens.length) {
          this.logger.warn(`[Queue] no device tokens found for user ${userId}`);
          return;
        }

        try {
          const result = await this.fcmService.sendMulticast(
            tokens.map((t) => t.token),
            title,
            message,
            serializedData,
          );

          if (result.invalidTokens.length) {
            await this.prisma.deviceToken.deleteMany({
              where: { token: { in: result.invalidTokens } },
            });
            this.logger.warn(
              `[Queue] removed ${result.invalidTokens.length} invalid device tokens for user ${userId}`,
            );
          }

          this.logger.log(
            `[Queue] notification sent for user ${userId}. success=${result.successCount}, failed=${result.failureCount}`,
          );
        } catch (err) {
          this.logger.error(`[Queue] FCM send failed for user ${userId}`, err);
        }
      },
      { connection },
    );

    this.worker.on('error', (err) => this.logger.error('[Queue] worker error', err));
    this.worker.on('failed', (job, err) =>
      this.logger.error(`[Queue] job failed ${job?.id}`, err),
    );
    this.worker.on('completed', (job) =>
      this.logger.log(`[Queue] job completed ${job.id}`),
    );

    this.logger.log('[Queue] worker initialized');
  }

  async onModuleDestroy() {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
      this.logger.log('[Queue] worker destroyed');
    }
  }
}
