import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "crypto";
import { PrismaService } from "../../prisma/prisma.service";
import {
  DisputeStatus,
  BookingStatus,
  PaymentStatus,
  Role,
} from "@prisma/client";
import { CreateDisputeDto } from "./dto/create-dispute.dto";
import {
  DisputeResolutionType,
  ResolveDisputeDto,
} from "./dto/resolve-dispute.dto";

@Injectable()
export class DisputesService {
  constructor(private readonly prisma: PrismaService) {}

  async createDispute(userId: string, dto: CreateDisputeDto) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
      include: {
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

    const isCustomer = booking.userId === userId;
    const isTasker = booking.tasker?.userId === userId;

    if (!isCustomer && !isTasker) {
      throw new ForbiddenException(
        "You can only dispute bookings that involve you",
      );
    }

    if (
      booking.status !== BookingStatus.CONFIRMED &&
      booking.status !== BookingStatus.IN_PROGRESS &&
      booking.status !== BookingStatus.COMPLETED
    ) {
      throw new BadRequestException(
        "Only confirmed, in-progress, or completed bookings can be disputed",
      );
    }

    const existingOpen = await this.prisma.dispute.findFirst({
      where: {
        bookingId: booking.id,
        status: {
          in: [DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW],
        },
      },
    });

    if (existingOpen) {
      throw new BadRequestException(
        "There is already an active dispute for this booking",
      );
    }

    const raisedById = userId;
    const againstUserId = isCustomer ? booking.tasker.userId : booking.userId;

    const dispute = await this.prisma.$transaction(async (tx) => {
      const created = await tx.dispute.create({
        data: {
          id: randomUUID(),
          bookingId: booking.id,
          raisedById,
          againstUserId,
          reason: dto.reason,
          description: dto.description,
          status: DisputeStatus.OPEN,
          updatedAt: new Date(),
        },
      });

      await tx.booking.update({
        where: { id: booking.id },
        data: { status: BookingStatus.DISPUTED },
      });

      return created;
    });

    return dispute;
  }

  async getMyDisputes(userId: string) {
    return this.prisma.dispute.findMany({
      where: {
        OR: [
          { raisedById: userId },
          { againstUserId: userId },
          {
            booking: {
              userId,
            },
          },
        ],
      },
      orderBy: { createdAt: "desc" },
      include: {
        booking: {
          include: {
            user: true,
            tasker: {
              include: { user: true },
            },
            payment: true,
          },
        },
        User_Dispute_raisedByIdToUser: true,
        User_Dispute_againstUserIdToUser: true,
      },
    });
  }

  async getAllDisputesForAdmin() {
    return this.prisma.dispute.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        booking: {
          include: {
            user: true,
            tasker: {
              include: { user: true },
            },
            payment: true,
          },
        },
        User_Dispute_raisedByIdToUser: true,
        User_Dispute_againstUserIdToUser: true,
      },
    });
  }

  async resolveDispute(
    adminId: string,
    disputeId: string,
    dto: ResolveDisputeDto,
  ) {
    const adminUser = await this.prisma.user.findUnique({
      where: { id: adminId },
    });

    if (
      !adminUser ||
      (adminUser.role !== Role.SUPER_ADMIN &&
        adminUser.role !== Role.SYSTEM_ADMIN)
    ) {
      throw new ForbiddenException("Only admins can resolve disputes");
    }

    const dispute = await this.prisma.dispute.findUnique({
      where: { id: disputeId },
      include: {
        booking: {
          include: {
            payment: true,
          },
        },
      },
    });

    if (!dispute) {
      throw new NotFoundException("Dispute not found");
    }

    if (
      dispute.status === DisputeStatus.RESOLVED ||
      dispute.status === DisputeStatus.REJECTED
    ) {
      throw new BadRequestException("Dispute is already closed");
    }

    return this.prisma.$transaction(async (tx) => {
      let newBookingStatus: BookingStatus | undefined;
      let newPaymentStatus: PaymentStatus | undefined;
      let refundAmount: number | undefined = dto.refundAmount;
      let disputeStatus: DisputeStatus;

      if (dto.resolution === DisputeResolutionType.FULL_REFUND) {
        disputeStatus = DisputeStatus.RESOLVED;
        newBookingStatus = BookingStatus.CANCELLED;
        newPaymentStatus = PaymentStatus.REFUNDED;

        if (!dispute.booking.payment) {
          throw new BadRequestException(
            "Cannot issue refund: no payment exists for this booking",
          );
        }

        if (!refundAmount || refundAmount <= 0) {
          refundAmount = dispute.booking.payment.amount;
        }
      } else if (dto.resolution === DisputeResolutionType.PARTIAL_REFUND) {
        disputeStatus = DisputeStatus.RESOLVED;
        newBookingStatus = BookingStatus.CANCELLED;
        newPaymentStatus = PaymentStatus.REFUNDED;

        if (!dispute.booking.payment) {
          throw new BadRequestException(
            "Cannot issue refund: no payment exists for this booking",
          );
        }

        if (!refundAmount || refundAmount <= 0) {
          throw new BadRequestException(
            "Partial refund requires a positive refundAmount",
          );
        }
      } else {
        disputeStatus = DisputeStatus.REJECTED;
      }

      const updatedDispute = await tx.dispute.update({
        where: { id: dispute.id },
        data: {
          status: disputeStatus,
          resolutionNote: dto.resolutionNote,
          refundAmount,
        },
      });

      if (newBookingStatus) {
        await tx.booking.update({
          where: { id: dispute.bookingId },
          data: { status: newBookingStatus },
        });
      }

      if (newPaymentStatus && dispute.booking.payment) {
        await tx.payment.update({
          where: { id: dispute.booking.payment.id },
          data: { status: newPaymentStatus },
        });
      }

      return updatedDispute;
    });
  }
}
