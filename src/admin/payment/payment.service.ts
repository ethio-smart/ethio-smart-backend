import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { lastValueFrom } from 'rxjs';
import { PrismaService } from '../../../prisma/prisma.service';
import * as crypto from 'crypto';
import { BookingStatus } from '@prisma/client';


@Injectable()
export class PaymentService {


  constructor(
    private readonly httpService: HttpService,
    private readonly prisma: PrismaService,
  ) {}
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


// async getPaymentsByBooking(bookingId: string) {
//   return this.prisma.payment.findMany({
//     where: {
//       bookingId,
//     },
//   });
// }

private resolvePaymentStatus(chapaStatus?: string): 'PAID' | 'REFUNDED' | 'FAILED' {
  const normalized = (chapaStatus || '').toLowerCase();
  if (normalized === 'success') {
    return 'PAID';
  }
  if (normalized === 'refunded') {
    return 'REFUNDED';
  }
  return 'FAILED';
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
