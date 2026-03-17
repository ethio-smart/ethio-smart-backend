import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { PaymentService } from '../payment/payment.service';

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentService: PaymentService,
  ) {}

  async createBooking(userId: string, dto: CreateBookingDto) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: dto.serviceRequestId },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    if (request.userId !== userId) {
      throw new ForbiddenException('You can only book your own service request');
    }

    const existingBooking = await this.prisma.booking.findUnique({
      where: { serviceRequestId: dto.serviceRequestId },
    });

    if (existingBooking) {
      throw new BadRequestException('This request is already booked');
    }

    const tasker = await this.prisma.tasker.findUnique({
      where: { id: dto.taskerId },
    });

    if (!tasker) {
      throw new NotFoundException('Tasker not found');
    }

    const booking = await this.prisma.booking.create({
      data: {
        userId,
        taskerId: dto.taskerId,
        serviceRequestId: dto.serviceRequestId,
      },
      include: {
        serviceRequest: true,
        user: true,
        tasker: true,
      },
    });

    // Optionally mark request as ACCEPTED when a booking is created
    await this.prisma.serviceRequest.update({
      where: { id: dto.serviceRequestId },
      data: { status: 'ACCEPTED' },
    });

    return booking;
  }

  async getBookingsForUser(userId: string) {
    return this.prisma.booking.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        serviceRequest: true,
        tasker: {
          include: {
            user: true,
          },
        },
        payment: true,
      },
    });
  }

  async getBookingsForTasker(taskerId: string | null) {
    if (!taskerId) {
      throw new ForbiddenException('You must be a tasker to view tasker bookings');
    }

    return this.prisma.booking.findMany({
      where: { taskerId },
      orderBy: { createdAt: 'desc' },
      include: {
        serviceRequest: true,
        user: true,
        payment: true,
      },
    });
  }

  async getBookingById(id: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        serviceRequest: true,
        user: true,
        tasker: {
          include: { user: true },
        },
        payment: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return booking;
  }

  async cancelBooking(userId: string, bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.userId !== userId) {
      throw new ForbiddenException('You can only cancel your own booking');
    }

    if (
      booking.status !== BookingStatus.AWAITING_PAYMENT &&
      booking.status !== BookingStatus.CONFIRMED
    ) {
      throw new BadRequestException(
        'Only awaiting or confirmed bookings can be cancelled',
      );
    }

    return this.prisma.booking.update({
      where: { id: bookingId },
      data: { status: BookingStatus.CANCELLED },
    });
  }

  async updateStatus(
    taskerId: string | null,
    bookingId: string,
    status: BookingStatus,
  ) {
    if (!taskerId) {
      throw new ForbiddenException('You must be a tasker to update booking status');
    }

    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.taskerId !== taskerId) {
      throw new ForbiddenException('You can only update your own bookings');
    }

    // Basic guard against invalid state changes
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException('Cancelled bookings cannot be updated');
    }

    return this.prisma.booking.update({
      where: { id: bookingId },
      data: { status },
    });
  }

  /**
   * Convenience helper that ties bookings to the existing payment module.
   * It forces the correct bookingId and can default the amount from the request budget.
   */
  async initializePaymentForBooking(
    userId: string,
    bookingId: string,
    paymentData: any,
  ) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        serviceRequest: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.userId !== userId) {
      throw new ForbiddenException(
        'You can only pay for bookings that belong to you',
      );
    }

    // Force the correct bookingId to keep integrity with the payment module
    const enrichedPaymentData: any = {
      ...paymentData,
      bookingId: booking.id,
    };
  
    // If amount is not explicitly provided, default to the request budget
    if (
      !enrichedPaymentData.amount &&
      booking.serviceRequest &&
      booking.serviceRequest.budget
    ) {
      enrichedPaymentData.amount = booking.serviceRequest.budget;
    }

    return this.paymentService.initializePayment(enrichedPaymentData);
  }
}
