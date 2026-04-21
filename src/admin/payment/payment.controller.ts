import { Controller, Post, Body, Get, Req, UseGuards, Param, Headers, HttpCode } from '@nestjs/common';
import { PaymentService } from '../payment/payment.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';

@Controller('admin')
export class PaymentsController {
  constructor(private readonly chapaService: PaymentService) {}


  @Get('payments')
async getAllPayments() {
  return this.chapaService.getAllPayments();
}

@Get('payments/:id')
getPayment(@Param('id') id: string) {
  return this.chapaService.getPaymentById(id);
}

  // @Get('/booking/:bookingId')
  // getPaymentsByBooking(@Param('bookingId') bookingId: string) {
  //   return this.chapaService.getPaymentsByBooking(bookingId);
  // }


}