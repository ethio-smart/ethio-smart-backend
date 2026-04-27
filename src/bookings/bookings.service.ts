import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { BookingStatus, PaymentStatus, RequestStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateBookingDto } from "./dto/create-booking.dto";
import { PaymentService } from "../payment/payment.service";
import { CreateReviewDto } from "./dto/create-review.dto";
import { PayoutsService } from "../payouts/payouts.service";

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentService: PaymentService,
    private readonly payoutsService: PayoutsService,
  ) {}

  async createBooking(userId: string, dto: CreateBookingDto) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: dto.serviceRequestId },
    });

    if (!request) {
      throw new NotFoundException("Service request not found");
    }

    if (request.userId !== userId) {
      throw new ForbiddenException(
        "You can only book your own service request",
      );
    }

    const existingBooking = await this.prisma.booking.findUnique({
      where: { serviceRequestId: dto.serviceRequestId },
    });

    if (existingBooking) {
      // Booking is created by the "first accept wins" flow.
      // If the client calls this endpoint again, return the existing booking.
      return existingBooking;
    }

    if (request.status !== RequestStatus.ACCEPTED) {
      throw new BadRequestException(
        "Booking can only be created after a tasker accepts your request",
      );
    }

    // Prefer the client-provided taskerId, but fall back to the accepted invitation.
    const taskerIdFromInvitation = dto.taskerId
      ? dto.taskerId
      : (
          await this.prisma.taskerRequestInvitation.findFirst({
            where: {
              serviceRequestId: dto.serviceRequestId,
              status: RequestStatus.ACCEPTED,
            },
          })
        )?.taskerId;

    if (!taskerIdFromInvitation) {
      throw new BadRequestException(
        "Cannot determine winner tasker for accepted request",
      );
    }

    const tasker = await this.prisma.tasker.findUnique({
      where: { id: taskerIdFromInvitation },
    });

    if (!tasker) {
      throw new NotFoundException("Tasker not found");
    }

    const booking = await this.prisma.booking.create({
      data: {
        userId,
        taskerId: taskerIdFromInvitation,
        serviceRequestId: dto.serviceRequestId,
      },
      include: {
        serviceRequest: true,
        user: true,
        tasker: true,
      },
    });

    return booking;
  }

  async getBookingsForUser(userId: string) {
    return this.prisma.booking.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        serviceRequest: {
          include: {
            category: true,
          },
        },
        tasker: {
          include: {
            user: true,
          },
        },
        payment: true,
      },
    });
  }

  async getBookings() {
    return this.prisma.booking.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        serviceRequest: {
          include: {
            category: true,
          },
        },
        user: true,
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
      throw new ForbiddenException(
        "You must be a tasker to view tasker bookings",
      );
    }

    return this.prisma.booking.findMany({
      where: { taskerId },
      orderBy: { createdAt: "desc" },
      include: {
        serviceRequest: {
          include: {
            category: true,
          },
        },
        user: true,
        payment: true,
        TaskCompletion: {
          select: {
            status: true,
          },
        },
      },
    });
  }

  async getCompletedBookingsForPayout(taskerId: string | null) {
    if (!taskerId) {
      throw new ForbiddenException(
        "You must be a tasker to view payout bookings",
      );
    }

    return this.prisma.booking.findMany({
      where: {
        taskerId,
        status: BookingStatus.COMPLETED,
        payment: {
          is: {
            status: PaymentStatus.PAID,
            Payout: null,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      include: {
        user: true,
        serviceRequest: {
          include: {
            category: true,
          },
        },
        payment: true,
      },
    });
  }

  async getBookingById(id: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        serviceRequest: {
          include: {
            category: true,
          },
        },
        user: true,
        tasker: {
          include: { user: true },
        },
        payment: true,
      },
    });

    if (!booking) {
      throw new NotFoundException("Booking not found");
    }

    return booking;
  }

  async getBookingByIdForUser(userId: string, id: string) {
    const booking = await this.getBookingById(id);

    const isCustomer = booking.userId === userId;
    const isTasker = booking.tasker?.userId === userId;

    if (!isCustomer && !isTasker) {
      throw new ForbiddenException("You can only view bookings that involve you");
    }

    return booking;
  }

  async cancelBooking(userId: string, bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { serviceRequest: true },
    });

    if (!booking) {
      throw new NotFoundException("Booking not found");
    }

    if (booking.userId !== userId) {
      throw new ForbiddenException("You can only cancel your own booking");
    }

    if (
      booking.status !== BookingStatus.AWAITING_PAYMENT &&
      booking.status !== BookingStatus.CONFIRMED
    ) {
      throw new BadRequestException(
        "Only awaiting or confirmed bookings can be cancelled",
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const cancelledBooking = await tx.booking.update({
        where: { id: bookingId },
        data: { status: BookingStatus.CANCELLED },
      });

      if (cancelledBooking.serviceRequestId) {
        await tx.serviceRequest.update({
          where: { id: cancelledBooking.serviceRequestId },
          data: { status: RequestStatus.CANCELLED },
        });

        await tx.taskerRequestInvitation.updateMany({
          where: { serviceRequestId: cancelledBooking.serviceRequestId },
          data: { status: RequestStatus.CANCELLED },
        });
      }

      return cancelledBooking;
    });
  }

  async updateStatus(
    taskerId: string | null,
    bookingId: string,
    status: BookingStatus,
  ) {
    if (!taskerId) {
      throw new ForbiddenException(
        "You must be a tasker to update booking status",
      );
    }

    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException("Booking not found");
    }

    if (booking.taskerId !== taskerId) {
      throw new ForbiddenException("You can only update your own bookings");
    }

    // Basic guard against invalid state changes
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException("Cancelled bookings cannot be updated");
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: { status },
      });

      // Requirement: only set ServiceRequest.taskerId after booking is confirmed.
      if (status === BookingStatus.CONFIRMED) {
        await tx.serviceRequest.update({
          where: { id: updatedBooking.serviceRequestId },
          data: { taskerId: updatedBooking.taskerId },
        });
      }

      return updatedBooking;
    });
  }

  async updateSchedule(
    userId: string | null,
    bookingId: string,
    preferedDate?: string,
  ) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        user: true,
        tasker: { include: { user: true } },
        payment: true,
      },
    });

    if (!booking) {
      throw new NotFoundException("Booking not found");
    }

    const isCustomer = booking.userId === userId;
    const isTasker = booking.tasker?.userId === userId;

    if (!isCustomer && !isTasker) {
      throw new ForbiddenException(
        "You can only reschedule bookings that involve you",
      );
    }

    if (booking.status === "COMPLETED") {
      throw new BadRequestException("Cannot reschedule a completed booking");
    }

    return this.prisma.booking.update({
      where: { id: bookingId },
      data: {
        serviceRequest: {
          update: {
            preferedDate: preferedDate ? new Date(preferedDate) : null,
          },
        },
      },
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
      throw new NotFoundException("Booking not found");
    }

    if (booking.userId !== userId) {
      throw new ForbiddenException(
        "You can only pay for bookings that belong to you",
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

  async executePayoutForBooking(
    userId: string,
    role: string | undefined,
    bookingId: string,
  ) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        tasker: { include: { user: true } },
        payment: true,
      },
    });

    if (!booking) throw new NotFoundException("Booking not found");

    const isTasker = booking.tasker?.userId === userId;
    const normalizedRole = (role ?? "").toString().toUpperCase();
    const isAdmin =
      normalizedRole === "SUPER_ADMIN" || normalizedRole === "SYSTEM_ADMIN";
    if (!isTasker && !isAdmin) {
      throw new ForbiddenException(
        "Only the assigned tasker or an admin can execute payout",
      );
    }

    if (!booking.payment) {
      throw new BadRequestException("Booking has no payment");
    }

    const accountNumber = booking.tasker?.bankAccountNumber ?? undefined;
    if (!accountNumber) {
      throw new BadRequestException(
        "Tasker bank account is missing (Tasker.bankAccountNumber)",
      );
    }

    const accountName = booking.tasker?.user
      ? `${booking.tasker.user.firstName} ${booking.tasker.user.lastName}`
      : undefined;

    return this.payoutsService.execute({
      paymentId: booking.payment.id,
      bankCode: "CBETETAA",
      accountNumber,
      accountName,
    });
  }
async createReview(userId: string, bookingId: string, dto: CreateReviewDto) {
  if (dto.rating < 1 || dto.rating > 5) {
    throw new BadRequestException("Rating must be between 1 and 5");
  }

  const booking = await this.prisma.booking.findUnique({
    where: { id: bookingId },
    include: { review: true },
  });

  if (!booking) {
    throw new NotFoundException("Booking not found");
  }

  if (booking.userId !== userId) {
    throw new ForbiddenException("You can only review your own booking");
  }

  if (booking.status !== BookingStatus.COMPLETED) {
    throw new BadRequestException("Only completed bookings can be reviewed");
  }

  if (booking.review) {
    throw new BadRequestException("Booking is already reviewed");
  }

  // 🔹 Step 1: Create review
  const review = await this.prisma.review.create({
    data: {
      bookingId,
      userId,
      taskerId: booking.taskerId,
      rating: dto.rating,
      comment: dto.comment,
    },
    include: {
      user: true,
      tasker: {
        include: { user: true },
      },
    },
  });

  // 🔹 Step 2: Recalculate tasker rating
  const aggregates = await this.prisma.review.aggregate({
    where: { taskerId: booking.taskerId },
    _avg: { rating: true },
    _count: { rating: true },
  });

  // 🔹 Step 3: Update Tasker table
  await this.prisma.tasker.update({
    where: { id: booking.taskerId },
    data: {
      rating: aggregates._avg.rating
        ? Number(aggregates._avg.rating.toFixed(2))
        : 0,
      totalReviews: aggregates._count.rating,
    },
  });

  return review;
}

                                   
  async getTaskerReviews(taskerId: string) {
    const [reviews, aggregates] = await Promise.all([
      this.prisma.review.findMany({
        where: { taskerId },
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              imageurl: true,
            },
          },
          booking: true,
        },
      }),
      this.prisma.review.aggregate({
        where: { taskerId },
        _avg: { rating: true },
        _count: { rating: true },
      }),
    ]);
        
    return {
      reviews,
      rating: {
        average: aggregates._avg.rating
          ? Number(aggregates._avg.rating.toFixed(2))
          : 0,
        totalReviews: aggregates._count.rating,
      },
    };
  }
}
