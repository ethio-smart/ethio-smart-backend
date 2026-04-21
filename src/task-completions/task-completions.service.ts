import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "crypto";
import { BookingStatus, TaskCompletionStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateTaskCompletionDto } from "./dto/create-task-completion.dto";

@Injectable()
export class TaskCompletionsService {
  constructor(private readonly prisma: PrismaService) {}

  async getTaskCompletionsForUser(userId: string) {
    return this.prisma.taskCompletion.findMany({
      where: {
        Booking: {
          userId,
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        Booking: {
          include: {
            serviceRequest: {
              include: {
                category: true,
              },
            },
          },
        },
        Tasker: {
          include: {
            user: true,
          },
        },
        Payout: true,
      },
    });
  }

  async getTaskCompletionsForTasker(taskerId: string | null) {
    if (!taskerId) {
      throw new ForbiddenException(
        "You must be a tasker to view task completions",
      );
    }

    return this.prisma.taskCompletion.findMany({
      where: {
        taskerId,
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        Booking: {
          include: {
            serviceRequest: {
              include: {
                category: true,
              },
            },
            user: true,
          },
        },
        Payout: true,
      },
    });
  }

  async createTaskCompletion(userId: string, dto: CreateTaskCompletionDto) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { userId },
    });

    if (!tasker) {
      throw new ForbiddenException(
        "You must be a tasker to submit task completion",
      );
    }

    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
      include: {
        serviceRequest: {
          include: {
            category: true,
          },
        },
        payment: {
          include: { Payout: true },
        },
      },
    });

    if (!booking) {
      throw new NotFoundException("Booking not found");
    }

    if (booking.taskerId !== tasker.id) {
      throw new ForbiddenException(
        "You can only submit completion for your own bookings",
      );
    }

    if (
      booking.status !== BookingStatus.CONFIRMED &&
      booking.status !== BookingStatus.IN_PROGRESS
    ) {
      throw new BadRequestException(
        "Only confirmed or in-progress bookings can be completed",
      );
    }

    const existingPendingCompletion =
      await this.prisma.taskCompletion.findFirst({
        where: {
          bookingId: booking.id,
          taskerId: tasker.id,
          status: TaskCompletionStatus.PENDING,
        },
      });

    if (existingPendingCompletion) {
      throw new BadRequestException(
        "A pending completion request already exists for this booking",
      );
    }

    const category = booking.serviceRequest?.category;
    const enrichedDynamicData = {
      ...(dto.dynamicData ?? {}),
      _context: {
        categoryId: category?.id ?? null,
        categoryName: category?.name ?? null,
      },
    };

    return this.prisma.taskCompletion.create({
      data: {
        id: randomUUID(),
        bookingId: booking.id,
        taskerId: tasker.id,
        completionNote: dto.completionNote,
        dynamicData: enrichedDynamicData,
        updatedAt: new Date(),
      },
      include: {
        Booking: {
          include: {
            serviceRequest: {
              include: {
                category: true,
              },
            },
          },
        },
        Tasker: {
          include: { user: true },
        },
      },
    });
  }

  // async getFormContext(userId: string, bookingId: string) {
  //   const tasker = await this.prisma.tasker.findUnique({
  //     where: { userId },
  //   });

  //   if (!tasker) {
  //     throw new ForbiddenException(
  //       'You must be a tasker to access task completion form context',
  //     );
  //   }

  //   const booking = await this.prisma.booking.findUnique({
  //     where: { id: bookingId },
  //     include: {
  //       serviceRequest: {
  //         include: {
  //           category: true,
  //         },
  //       },
  //     },
  //   });

  //   if (!booking) {
  //     throw new NotFoundException('Booking not found');
  //   }

  //   if (booking.taskerId !== tasker.id) {
  //     throw new ForbiddenException(
  //       'You can only access form context for your own bookings',
  //     );
  //   }

  //   if (!booking.serviceRequest?.category) {
  //     throw new BadRequestException(
  //       'Category not found for the booking service request',
  //     );
  //   }

  //   return {
  //     bookingId: booking.id,
  //     serviceRequestId: booking.serviceRequestId,
  //     category: booking.serviceRequest.category,
  //   };
  // }

  async updateStatus(
    userId: string,
    completionId: string,
    status: TaskCompletionStatus,
    decisionNote?: string,
  ) {
    if (
      status !== TaskCompletionStatus.ACCEPTED &&
      status !== TaskCompletionStatus.DECLINED
    ) {
      throw new BadRequestException(
        "Only ACCEPTED or DECLINED are allowed for client review",
      );
    }

    const completion = await this.prisma.taskCompletion.findUnique({
      where: { id: completionId },
      include: {
        Booking: {
          include: {
            serviceRequest: {
              include: {
                category: true,
              },
            },
          },
        },
      },
    });

    if (!completion) {
      throw new NotFoundException("Task completion not found");
    }

    if (completion.Booking.userId !== userId) {
      throw new ForbiddenException(
        "Only the request owner can review task completion",
      );
    }

    if (completion.status !== TaskCompletionStatus.PENDING) {
      throw new BadRequestException("Task completion is already reviewed");
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedCompletion = await tx.taskCompletion.update({
        where: { id: completion.id },
        data: {
          status,
        },
        include: {
          Booking: {
            include: {
              serviceRequest: {
                include: {
                  category: true,
                },
              },
            },
          },
          Tasker: {
            include: { user: true },
          },
          Payout: true,
        },
      });

      if (status === TaskCompletionStatus.ACCEPTED) {
        await tx.booking.update({
          where: { id: completion.bookingId },
          data: { status: BookingStatus.COMPLETED },
        });
      }

      return updatedCompletion;
    });
  }
}
