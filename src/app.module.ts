import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { BookingsModule } from "./bookings/bookings.module";
import { UsersModule } from "./users/users.module";
import { ServicesModule } from "./services/services.module";
import { AuthModule } from "./auth/auth.module";
import { PrismaModule } from "../prisma/prisma.module";
import { CategoriesModule } from "./category/category.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { PaymentModule } from "./payment/payment.module";
import { RequestModule } from "./request/request.module";
import { AiModule } from "./ai/ai.module";
import { AdminModule } from "./admin/admin.module";
import { DisputesModule } from "./disputes/disputes.module";
import { TaskCompletionsModule } from "./task-completions/task-completions.module";
import { PayoutsModule } from "./payouts/payouts.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    AdminModule,
    PrismaModule,
    BookingsModule,
    UsersModule,
    ServicesModule,
    AuthModule,
    CategoriesModule,
    NotificationsModule,
    PaymentModule,
    RequestModule,
    DisputesModule,
    TaskCompletionsModule,
    PayoutsModule,
    AiModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
