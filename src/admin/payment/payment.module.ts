import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';

import { PaymentService } from './payment.service';
import { PaymentsController } from './payment.controller';


@Module({
  imports: [
    HttpModule,
    ConfigModule.forRoot(),
  ],
  controllers: [PaymentsController],
  providers: [
    PaymentService,
  ],
  exports: [PaymentService],
})
export class PaymentModule {}