import { Module } from '@nestjs/common';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { PaymentModule } from '../payment/payment.module';
import { PayoutsModule } from "../payouts/payouts.module";

@Module({
  imports: [PaymentModule, PayoutsModule],
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
