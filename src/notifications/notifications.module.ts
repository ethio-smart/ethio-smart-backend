import { Module } from '@nestjs/common';
import { Queue } from 'bullmq';
import { NotificationsService } from './notifications.service';
import { NotificationsQueueConsumer } from './notifications.queue-consumer';
import { FcmService } from './fcm.service';
import { NotificationsController } from './notifications.controller';

@Module({
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    NotificationsQueueConsumer,
    FcmService,
    {
      provide: 'NOTIFICATIONS_QUEUE',
      useFactory: () => {
        const connection = {
          url: process.env.REDIS_URL,
         // url: process.env.REDIS_URL || 'redis://localhost:6379',
        };
        return new Queue('notifications', { connection });
      },
    },
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}


