import { Module } from '@nestjs/common';
import { UsersModule } from './users/users.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { PaymentModule } from 'src/admin/payment/payment.module';


@Module({
  imports: [
    UsersModule,
    AnalyticsModule,
    PaymentModule
  ],
})
export class AdminModule {}
