import { Controller, Post, Body, Get, Req, UseGuards, Param, Headers, HttpCode } from '@nestjs/common';
import { PaymentService } from '../payment/payment.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
@Controller('payments')
export class PaymentsController {
  constructor(private readonly chapaService: PaymentService) {}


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


}