import { Controller, Post, Body, Get, Req, UseGuards, Param, Headers, HttpCode } from '@nestjs/common';
import { PaymentService } from '../payment/payment.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
@Controller('payments')
export class PaymentsController {
  constructor(private readonly chapaService: PaymentService) {}

  // @Post('initialize/:bookingId')
  // async initializePayment(
  //   @Param('bookingId') bookingId: string,
  //   @Body() paymentData: any) {
  //   return this.chapaService.initializePayment(bookingId,paymentData);
  // }

  @Post('verify')
  async verifyPayment(@Body('transactionId') transactionId: string) {
    return this.chapaService.verifyPayment(transactionId);
  }
  
  @Get()
async getAllPayments() {
  return this.chapaService.getAllPayments();
}

@Get(':id')
getPayment(@Param('id') id: string) {
  return this.chapaService.getPaymentById(id);
}

  @Get('/booking/:bookingId')
  getPaymentsByBooking(@Param('bookingId') bookingId: string) {
    return this.chapaService.getPaymentsByBooking(bookingId);
  }


@Post('webhook')
@HttpCode(200)
async chapaWebhook(
  @Body() payload: any,
  @Headers('chapa-signature') chapaSignature?: string,
  @Headers('x-chapa-signature') xChapaSignature?: string,
) {
  // Keep a single argument call to avoid TS incremental stale-signature issues.
  return this.chapaService.handleWebhook({
    ...payload,
    __signatures: {
      chapaSignature,
      xChapaSignature,
    },
  });
}

  @UseGuards(JwtAuthGuard)
  @Get('me/history')
  async getMyPayments(@Req() req) {
    const userId = req.user.id; 

    return this.chapaService.getMyPayments(userId);
}
}