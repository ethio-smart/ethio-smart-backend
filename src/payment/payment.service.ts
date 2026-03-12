import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ChapaConfigService } from './chapa/chapa.config.service';
import { lastValueFrom } from 'rxjs';
import { ChapaUtilsService } from './chapa/chapa.util.service';
import { PrismaService } from '../../prisma/prisma.service';


@Injectable()
export class PaymentService {


  constructor(
    private readonly httpService: HttpService,
    private readonly chapaConfigService: ChapaConfigService,
    private readonly chapaUtilsService: ChapaUtilsService,
    private readonly prisma: PrismaService,
  ) {}

  async initializePayment(paymentData: any): Promise<any> {
    const secret = this.chapaConfigService.secretKey;
    const txRef = this.chapaUtilsService.generateTxRef();

    paymentData.tx_ref = txRef;
    console.log(paymentData.tx_ref);

    const response = await lastValueFrom(
      this.httpService.post(
        'https://api.chapa.co/v1/transaction/initialize',
        paymentData,
        {
          headers: {
            Authorization: `Bearer ${secret}`,
          },
        },
      ),
    );
 await this.prisma.payment.create({
    data: {
      amount: paymentData.amount,
      chapaRef: txRef,
      bookingId: paymentData.bookingId,
      status: 'PENDING',
    },
  });
    return response.data;
  }

  async verifyPayment(transactionId: string): Promise<any> {
    const secret = this.chapaConfigService.secretKey;

    const response = await lastValueFrom(
      this.httpService.get(
        `https://api.chapa.co/v1/transaction/verify/${transactionId}`,
        {
          headers: {
            Authorization: `Bearer ${secret}`,
          },
        },
      ),
    );

  const payment = response.data.data;

  if (payment.status === 'success') {
    await this.prisma.payment.update({
      where: {
        chapaRef: transactionId,
      },
      data: {
        status: 'PAID',
      },
    });
  } else {
    await this.prisma.payment.update({
      where: {
        chapaRef: transactionId,
      },
      data: {
        status: 'FAILED',
      },
    });
  }

    return response.data;
  }
  /////get payments
  async getAllPayments() {
  return this.prisma.payment.findMany({
    orderBy: {
      createdAt: 'desc',
    },
    include: {
      booking: true,
    },
  });
}

//singlepayment
async getPaymentById(id: string) {
  return this.prisma.payment.findUnique({
    where: { id },
    include: { booking: true },
  });
}
//payment by booking


async getPaymentsByBooking(bookingId: string) {
  return this.prisma.payment.findMany({
    where: {
      bookingId,
    },
  });
}


}
