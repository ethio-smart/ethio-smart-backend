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

    paymentData.callback_url =
      'https://ethio-smart-backend.onrender.com/payments/webhook';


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

  // 🔍 VERIFY PAYMENT (manual or internal use)
  async verifyPayment(txRef: string): Promise<any> {
    const secret = this.chapaConfigService.secretKey;

    const response = await lastValueFrom(
      this.httpService.get(
        `https://api.chapa.co/v1/transaction/verify/${txRef}`,
        {
          headers: {
            Authorization: `Bearer ${secret}`,
          },
        },
      ),
    );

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
//////webhook

async handleWebhook(payload: any) {
  const txRef = payload.tx_ref || payload.data?.tx_ref;

  const verification = await this.verifyPayment(txRef);

  if (verification.data.status === 'success') {
    await this.prisma.payment.update({
      where: {
        chapaRef: txRef,
      },
      data: {
        status: 'PAID',
      },
    });
  } else {
    await this.prisma.payment.update({
      where: {
        chapaRef: txRef,
      },
      data: {
        status: 'FAILED',
      },
    });
  }

  return { message: 'Webhook processed' };
}
async getMyPayments(userId: string) {
  return this.prisma.payment.findMany({
    where: {
      booking: {
        userId: userId, 
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    include: {
      booking: {
        include: {
          serviceRequest: true, 
          tasker: true,
        },
      },
    },
  });
}

}
