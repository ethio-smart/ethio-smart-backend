import { Module } from "@nestjs/common";
import { ServicesService } from "./services.service";
import { ServicesController } from "./services.controller";
import { PrismaService } from "../../prisma/prisma.service";
import { AiModule } from "../ai/ai.module";

@Module({
  imports: [AiModule],
  providers: [ServicesService, PrismaService],
  controllers: [ServicesController],
})
export class ServicesModule {}
