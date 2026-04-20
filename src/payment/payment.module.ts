import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';

import { PaymentService } from './payment.service';
import { PaymentsController } from './payment.controller';
import { ChapaConfigService } from './chapa/chapa.config.service';
import { ChapaUtilsService } from './chapa/chapa.util.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    HttpModule,
    ConfigModule.forRoot(),
    NotificationsModule,
  ],
  controllers: [PaymentsController],
  providers: [
    PaymentService,
    ChapaConfigService,
    ChapaUtilsService,
  ],
  exports: [PaymentService],
})
export class PaymentModule {}