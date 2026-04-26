import { Module } from "@nestjs/common";
import { UsersService } from "./users.service";
import { UsersController } from "./users.controller";
import { NotificationsModule } from "../../notifications/notifications.module";
import { AiModule } from "../../ai/ai.module";
import { BookingsModule } from "../../bookings/bookings.module";

@Module({
  imports: [NotificationsModule, AiModule, BookingsModule],
  providers: [UsersService],
  controllers: [UsersController],
})
export class UsersModule {}
