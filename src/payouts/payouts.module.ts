import { Module } from "@nestjs/common";
import { HttpModule } from "@nestjs/axios";
import { ConfigModule } from "@nestjs/config";
import { PayoutsController } from "./payouts.controller";
import { PayoutsService } from "./payouts.service";
import { ChapaConfigService } from "../payment/chapa/chapa.config.service";
import { ChapaTransfersService } from "./providers/chapa-transfers.service";

@Module({
  imports: [HttpModule, ConfigModule.forRoot()],
  controllers: [PayoutsController],
  providers: [PayoutsService, ChapaConfigService, ChapaTransfersService],
  exports: [PayoutsService],
})
export class PayoutsModule {}

