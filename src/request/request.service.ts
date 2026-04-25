import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { randomUUID } from "crypto";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateRequestDto } from "./dto/create-request.dto";
import { CreateRequestFromServiceDto } from "./dto/create-request-from-service.dto";
import { BookingStatus, NotificationType, RequestStatus } from "@prisma/client";
import { NotificationsService } from "../notifications/notifications.service";
import { sendSMS } from "../util/sms";
import { Logger } from '@nestjs/common';

@Injectable()
export class RequestService {
  private readonly logger = new Logger(RequestService.name); // ✅ here

  constructor(
    private prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private sendInviteSmsInBackground(
    smsTargets: Array<{
      id: string;
      user?: {
        firstName: string | null;
        phone: string | null;
      } | null;
    }>,
  ): void {
    void Promise.allSettled(
      smsTargets.map(async (tasker) => {
        const phone = tasker.user?.phone;

        if (!phone) {
          this.logger.warn(
            `Skipping SMS: no phone number | taskerId=${tasker.id}`,
          );
          return;
        }

        const message = `Hello ${tasker.user?.firstName ?? "Tasker"}, you have received a new service request invitation.`;
        const result = await sendSMS(phone, message);

        if (result.success) {
          this.logger.log(`SMS sent | taskerId=${tasker.id} | to=${phone}`);
          return;
        }

        this.logger.error(
          `SMS failed | taskerId=${tasker.id} | to=${phone} | message=${result.message}`,
        );
      }),
    ).then((results) => {
      const failedCount = results.filter(
        (r) => r.status === "rejected",
      ).length;

      this.logger.log(
        `SMS dispatch finished | attempted=${results.length} | failed=${failedCount}`,
      );
    });
  }


  // POST /requests
  async createRequest(userId: string, dto: CreateRequestDto) {
    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
    });

    if (!category) {
      throw new BadRequestException("Invalid categoryId");
    }

    // Customer creates the request. Invitations are created only when customer
    // explicitly sends the request to selected taskers (see inviteTaskers()).
    return this.prisma.serviceRequest.create({
      data: {
        userId,
        tittle: dto.tittle,
        description: dto.description,
        budget: dto.budget,
        location: dto.location,
        preferedDate: dto.preferedDate,
        categoryId: dto.categoryId,
        dynamicData: dto.dynamicData,
      },
    });
  }

async inviteTaskers(
  userId: string,
  serviceRequestId: string,
  taskerIds: string[],
) {
  this.logger.log(`Starting inviteTaskers | userId=${userId} | requestId=${serviceRequestId}`);

  const request = await this.prisma.serviceRequest.findUnique({
    where: { id: serviceRequestId },
  });

  if (!request) {
    this.logger.warn(`Request not found | requestId=${serviceRequestId}`);
    throw new NotFoundException("Request not found");
  }

  if (request.userId !== userId) {
    this.logger.warn(`Unauthorized invite attempt | userId=${userId} | ownerId=${request.userId}`);
    throw new ForbiddenException(
      "You can only invite taskers for your own request",
    );
  }

  if (request.status !== RequestStatus.PENDING) {
    this.logger.warn(`Invalid status for invite | status=${request.status}`);
    throw new BadRequestException("Only pending requests can be invited");
  }

  if (!taskerIds || taskerIds.length === 0) {
    this.logger.warn(`No taskers provided`);
    throw new BadRequestException("No taskers provided");
  }

  this.logger.log(`Fetching valid taskers | count=${taskerIds.length}`);

  const validTaskers = await this.prisma.tasker.findMany({
    where: {
      id: { in: taskerIds },
      isVerified: true,
      availability: true,
      status: "APPROVED",
    },
    select: {
      id: true,
      userId: true,
      user: {
        select: {
          firstName: true,
          phone: true,
        },
      },
    },
  });

  this.logger.log(`Valid taskers found | count=${validTaskers.length}`);

  if (validTaskers.length === 0) {
    this.logger.warn(`No valid taskers after filtering`);
    throw new BadRequestException("No valid taskers found");
  }

  // Create invitations
  this.logger.log(`Creating invitations`);

  await this.prisma.taskerRequestInvitation.createMany({
    data: validTaskers.map((t) => ({
      id: randomUUID(),
      serviceRequestId,
      taskerId: t.id,
      status: RequestStatus.PENDING,
      updatedAt: new Date(),
    })),
    skipDuplicates: true,
  });

  this.logger.log(`Invitations created`);

  // Fetch ALL invitations for this request
  const invitations = await this.prisma.taskerRequestInvitation.findMany({
    where: { serviceRequestId },
    select: {
      taskerId: true,
      status: true,
    },
  });

  this.logger.log(`Fetched invitations | total=${invitations.length}`);

  // Notifications
  this.logger.log(`Sending notifications`);

  await Promise.all(
    validTaskers.map((tasker) =>
      this.notificationsService.enqueueNotification({
        userId: tasker.userId,
        type: NotificationType.TASKER_REQUEST,
        title: "New service request",
        message: "You have received a new service request invitation.",
        entityType: "SERVICE_REQUEST",
        entityId: serviceRequestId,
        data: {
          serviceRequestId,
        },
      }),
    ),
  );

  this.logger.log(`Notifications enqueued`);

  // SMS
  const smsTargets = validTaskers.filter((tasker) => Boolean(tasker.user?.phone));
  this.logger.log(`Sending SMS | count=${smsTargets.length}`);

  this.sendInviteSmsInBackground(smsTargets);
  this.logger.log(`SMS dispatch started (non-blocking)`);

  this.logger.log(`inviteTaskers completed successfully`);

  return {
    serviceRequestId,
    status: request.status,
    invitedTaskers: invitations,
  };
}

  async createRequestFromService(
    userId: string,
    serviceId: string,
    dto: CreateRequestFromServiceDto,
  ) {
    if (!dto.location) {
      throw new BadRequestException("location is required");
    }

    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
      include: {
        tasker: true,
        category: true,
      },
    });

    if (!service) {
      throw new NotFoundException("Service not found");
    }

    if (!service.isActive) {
      throw new BadRequestException("Service is not active");
    }

    const createdRequest = await this.prisma.$transaction(async (tx) => {
      const request = await tx.serviceRequest.create({
        data: {
          userId,
          tittle: service.title,
          description: service.description,
          budget: service.price,
          location: dto.location,
          preferedDate: dto.preferedDate,
          categoryId: service.categoryId,
          dynamicData: {
            source: "SERVICE",
            sourceService: {
              id: service.id,
              title: service.title,
              description: service.description,
              price: service.price,
              priceType: service.priceType,
              categoryId: service.categoryId,
              taskerId: service.taskerId,
            },
            notes: dto.notes ?? null,
            ...(dto.dynamicData ?? {}),
          },
        },
      });

      await tx.taskerRequestInvitation.create({
        data: {
          id: randomUUID(),
          serviceRequestId: request.id,
          taskerId: service.taskerId,
          status: RequestStatus.PENDING,
          updatedAt: new Date(),
        },
      });

      return tx.serviceRequest.findUnique({
        where: { id: request.id },
        include: {
          category: true,
          TaskerRequestInvitation: {
            include: {
              tasker: {
                include: {
                  user: true,
                },
              },
            },
          },
        },
      });
    });

    await this.notificationsService.enqueueNotification({
      userId: service.tasker.userId,
      type: NotificationType.TASKER_REQUEST,
      title: "New direct service request",
      message:
        "You received a direct service request from your listed service.",
      entityType: "SERVICE_REQUEST",
      entityId: createdRequest?.id ?? "",
      data: {
        serviceRequestId: createdRequest?.id ?? "",
      },
    });

    return createdRequest;
  }

  // GET /requests?status=&categoryId=
  async browse(params: {
    status?: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED" | "CANCELLED";
    categoryId?: string;
    userId?: string; // ← add this
    page?: number;
    limit?: number;
  }) {
    const { status, categoryId, userId, page = 1, limit = 10 } = params;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status) where.status = status;
    if (categoryId) where.categoryId = categoryId;
    if (userId) where.userId = userId;
    const [data, total] = await Promise.all([
      this.prisma.serviceRequest.findMany({
        where,
        include: {
          category: true,
          user: true,
          tasker: true,
        },
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.serviceRequest.count({ where }),
    ]);

    return {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      data,
    };
  }

  // PATCH /requests/:id/cancel
  async cancel(userId: string, requestId: string) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) throw new NotFoundException("Request not found");

    if (request.userId !== userId) {
      throw new ForbiddenException("You can only cancel your own request");
    }

    if (request.status !== RequestStatus.PENDING) {
      throw new BadRequestException("Only pending requests can be cancelled");
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.taskerRequestInvitation.updateMany({
        where: { serviceRequestId: requestId },
        data: { status: RequestStatus.CANCELLED },
      });

      return tx.serviceRequest.update({
        where: { id: requestId },
        data: { status: RequestStatus.CANCELLED },
      });
    });
  }

  async getIncomingRequests(userId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { userId },
    });

    if (!tasker) {
      throw new NotFoundException("Tasker profile not found");
    }

    return this.prisma.taskerRequestInvitation.findMany({
      where: {
        taskerId: tasker.id,
      },
      include: {
        serviceRequest: {
          include: {
            user: true,
            category: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }
  async getOutgoingRequests(userId: string) {
    return this.prisma.serviceRequest.findMany({
      where: {
        userId: userId,
      },
      include: {
        category: true,
        TaskerRequestInvitation: {
          include: {
            tasker: {
              include: {
                user: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  async acceptInvitation(userId: string, invitationId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { userId },
    });

    if (!tasker) {
      throw new ForbiddenException(
        "You must be a tasker to accept invitations",
      );
    }

    const taskerId = tasker.id;

    const booking = await this.prisma.$transaction(async (tx) => {
      const invitation = await tx.taskerRequestInvitation.findUnique({
        where: { id: invitationId },
        include: { serviceRequest: true },
      });

      if (!invitation) {
        throw new NotFoundException("Invitation not found");
      }

      if (invitation.taskerId !== taskerId) {
        throw new ForbiddenException("This invitation is not for you");
      }

      if (invitation.status !== RequestStatus.PENDING) {
        throw new BadRequestException("Invitation is not pending anymore");
      }

      const requestUpdate = await tx.serviceRequest.updateMany({
        where: {
          id: invitation.serviceRequestId,
          status: RequestStatus.PENDING,
        },
        data: { status: RequestStatus.ACCEPTED },
      });

      if (requestUpdate.count === 0) {
        throw new BadRequestException(
          "Request already accepted by another tasker",
        );
      }

      const createdBooking = await tx.booking.create({
        data: {
          userId: invitation.serviceRequest.userId,
          taskerId,
          serviceRequestId: invitation.serviceRequestId,
          status: BookingStatus.AWAITING_PAYMENT,
        },
      });

      await tx.taskerRequestInvitation.update({
        where: { id: invitationId },
        data: { status: RequestStatus.ACCEPTED },
      });

      await tx.taskerRequestInvitation.updateMany({
        where: {
          serviceRequestId: invitation.serviceRequestId,
          taskerId: { not: taskerId },
          status: RequestStatus.PENDING,
        },
        data: { status: RequestStatus.CANCELLED },
      });

      return createdBooking;
    });

    const acceptedInvitation =
      await this.prisma.taskerRequestInvitation.findUnique({
        where: { id: invitationId },
        include: {
          serviceRequest: true,
        },
      });

    if (acceptedInvitation?.serviceRequest.userId) {
      await this.notificationsService.enqueueNotification({
        userId: acceptedInvitation.serviceRequest.userId,
        type: NotificationType.SERVICE_REQUEST,
        title: "Request accepted",
        message: "Your request has been accepted. Please proceed with payment.",
        entityType: "SERVICE_REQUEST",
        entityId: acceptedInvitation.serviceRequestId,
        data: {
          serviceRequestId: acceptedInvitation.serviceRequestId,
          bookingId: booking.id,
        },
      });
    }

    return booking;
  }

  async rejectInvitation(taskerId: string | null, invitationId: string) {
    if (!taskerId) {
      throw new ForbiddenException(
        "You must be a tasker to reject invitations",
      );
    }

    const updated = await this.prisma.taskerRequestInvitation.updateMany({
      where: {
        id: invitationId,
        taskerId,
        status: RequestStatus.PENDING,
      },
      data: { status: RequestStatus.REJECTED },
    });

    if (updated.count === 0) {
      throw new BadRequestException("Invitation is not pending anymore");
    }

    return { invitationId, status: RequestStatus.REJECTED };
  }
}