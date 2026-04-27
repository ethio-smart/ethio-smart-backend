import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { CreatePayoutDto } from "./dto/create-payout.dto";
import { ExecutePayoutDto } from "./dto/execute-payout.dto";
import { UpdatePayoutDto } from "./dto/update-payout.dto";
import { PayoutsService } from "./payouts.service";

@Controller("payouts")
export class PayoutsController {
  constructor(private readonly payoutsService: PayoutsService) {}

  /**
   * Creates and sends a payout transfer via Chapa, with server-side calculation.
   */
  @Post("execute")
  execute(@Body() dto: ExecutePayoutDto) {
    return this.payoutsService.execute(dto);
  }

  /**
   * Pull latest transfer status from Chapa and sync the payout record.
   */
  @Post(":id/verify")
  verify(@Param("id") id: string) {
    return this.payoutsService.verify(id);
  }

  @Post()
  create(@Body() dto: CreatePayoutDto) {
    return this.payoutsService.create(dto);
  }

  @Get()
  findAll() {
    return this.payoutsService.findAll();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.payoutsService.findOne(id);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdatePayoutDto) {
    return this.payoutsService.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.payoutsService.remove(id);
  }
}

