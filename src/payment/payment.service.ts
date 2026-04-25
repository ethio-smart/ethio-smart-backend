import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ChapaConfigService } from './chapa/chapa.config.service';
import { lastValueFrom } from 'rxjs';
import { ChapaUtilsService } from './chapa/chapa.util.service';
import { PrismaService } from '../../prisma/prisma.service';
import * as crypto from 'crypto';
import { BookingStatus, NotificationType } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';


@Injectable()
export class PaymentService {


  constructor(
    private readonly httpService: HttpService,
    private readonly chapaConfigService: ChapaConfigService,
    private readonly chapaUtilsService: ChapaUtilsService,
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}
 async initializePayment(paymentData: any): Promise<any> {
    const secret = this.chapaConfigService.secretKey;
    const txRef = this.chapaUtilsService.generateTxRef();

    paymentData.tx_ref = txRef;

    paymentData.callback_url =
      'https://ethio-smart-backend-xttm.onrender.com/payments/webhook';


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

private verifyWebhookSignature(
  payload: unknown,
  chapaSignature?: string,
  xChapaSignature?: string,
) {
  const secret = this.chapaConfigService.webhookSecret;
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');

  const isChapaSignatureValid =
    !!chapaSignature && chapaSignature === expectedSignature;
  const isXChapaSignatureValid =
    !!xChapaSignature && xChapaSignature === expectedSignature;

  if (!isChapaSignatureValid && !isXChapaSignatureValid) {
    throw new UnauthorizedException('Invalid Chapa webhook signature');
  }
}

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

private async syncBookingStatusAfterPayment(
  bookingId: string,
  paymentStatus: 'PAID' | 'REFUNDED' | 'FAILED',
) {
  console.log('🔹 syncBookingStatusAfterPayment called');
  console.log('BookingId:', bookingId, 'PaymentStatus:', paymentStatus);

  if (paymentStatus !== 'PAID') {
    console.log('❌ Payment not PAID, skipping booking update');
    return;
  }

  const booking = await this.prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      tasker: {
        select: {
          userId: true,
        },
      },
    },
  });

  if (!booking) {
    console.log('❌ Booking not found for ID:', bookingId);
    return;
  }

  console.log('Current Booking Status:', booking.status);

  // Allow update if booking is not already confirmed
  if (booking.status === BookingStatus.CONFIRMED) {
    console.log('ℹ️ Booking already CONFIRMED, skipping update');
    return;
  }

  try {
    const result = await this.prisma.$transaction([
      this.prisma.booking.update({
        where: { id: bookingId },
        data: { status: BookingStatus.CONFIRMED },
      }),
      this.prisma.serviceRequest.update({
        where: { id: booking.serviceRequestId },
        data: { taskerId: booking.taskerId },
      }),
    ]);

    console.log('✅ Booking status updated to CONFIRMED');
    console.log('Transaction result:', result);

    await this.notificationsService.enqueueNotification({
      userId: booking.userId,
      type: NotificationType.PAYMENT_UPDATE,
      title: 'Payment confirmed',
      message: 'Your payment was confirmed and the booking is now confirmed.',
      entityType: 'BOOKING',
      entityId: bookingId,
      data: {
        bookingId,
      },
    });

    if (booking.tasker?.userId) {
      await this.notificationsService.enqueueNotification({
        userId: booking.tasker.userId,
        type: NotificationType.BOOKING_UPDATE,
        title: 'Booking confirmed',
        message: 'A customer payment was confirmed and your booking is now confirmed.',
        entityType: 'BOOKING',
        entityId: bookingId,
        data: {
          bookingId,
        },
      });
    }
  } catch (err) {
    console.error('❌ Error updating booking status:', err);
  }
}
async handleWebhook(payload: any) {
  console.log('🔹 Webhook received');
  console.log('Payload:', payload);

  // Remove signature verification completely
  const txRef = payload.tx_ref || payload.data?.tx_ref;
  if (!txRef) {
    console.log('❌ Missing tx_ref in webhook payload');
    throw new BadRequestException('Missing tx_ref in webhook payload');
  }

  console.log('Transaction Reference:', txRef);

  const existingPayment = await this.prisma.payment.findUnique({
    where: { chapaRef: txRef },
  });

  if (!existingPayment) {
    console.log('❌ No payment found for txRef:', txRef);
    return { message: 'Webhook acknowledged: no matching payment found' };
  }

  console.log('Existing Payment Status:', existingPayment.status);

  // Always verify with Chapa API to get the latest status
  const verification = await this.verifyPayment(txRef);
  console.log('Payment Verification Response:', verification);

  const nextStatus = this.resolvePaymentStatus(verification?.data?.status);
  console.log('Resolved Payment Status:', nextStatus);

  if (existingPayment.status !== nextStatus) {
    console.log(`Updating payment status from ${existingPayment.status} -> ${nextStatus}`);
    await this.prisma.payment.update({
      where: { chapaRef: txRef },
      data: { status: nextStatus },
    });
  } else {
    console.log('Payment status already up to date');
  }

  await this.syncBookingStatusAfterPayment(existingPayment.bookingId, nextStatus);

  console.log('🔹 Webhook processing complete');
  return { message: 'Webhook processed without signature check' };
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
