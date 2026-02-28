import { Controller, Post, Body, Get, Req } from '@nestjs/common';
import { PaymentService } from '../payment/payment.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly chapaService: PaymentService) {}

  @Post('initialize')
  async initializePayment(@Body() paymentData: any) {
    return this.chapaService.initializePayment(paymentData);
  }

  @Post('verify')
  async verifyPayment(@Body('transactionId') transactionId: string) {
    return this.chapaService.verifyPayment(transactionId);
  }
}