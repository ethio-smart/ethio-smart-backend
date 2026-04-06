import { Controller, Post, Body, Get, Req,UseGuards , Param } from '@nestjs/common';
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
async chapaWebhook(@Body() payload: any) {
  console.log('🔔 Chapa webhook received:', payload);
  return this.chapaService.handleWebhook(payload);
}

  @UseGuards(JwtAuthGuard)
  @Get('me/history')
  async getMyPayments(@Req() req) {
    const userId = req.user.id; 

    return this.chapaService.getMyPayments(userId);
}
}