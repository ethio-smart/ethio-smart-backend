import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, Role, Tasker } from "@prisma/client";
import { PrismaService } from "../../../prisma/prisma.service";
import { UpdateTaskerDto } from "./dto/update-tasker.dto";
import { NotificationsService } from "../../notifications/notifications.service";
import { NotificationType } from "@prisma/client";
import { BookingStatus, PaymentStatus } from "@prisma/client";
import { AiService } from "../../ai/ai.service";
import { BackfillTaskerEmbeddingsDto } from "./dto/backfill-tasker-embeddings.dto";
import { sendSMS } from "../../util/sms";
import { CreateOfficerDto } from "./dto/create-officer.dto";
import * as bcrypt from "bcrypt";

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private aiService: AiService,
  ) {}
  
  private readonly earningPaymentStatuses: PaymentStatus[] = [
    PaymentStatus.PAID,
    PaymentStatus.RELEASED,
  ];
  // ----------------- USER -----------------
  async getAllUsers() {
    return this.prisma.user.findMany({
      include: { tasker: true },
      orderBy: { createdAt: "desc" },
    });
  }

  async getUserById(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { tasker: true },
    });
    if (!user) throw new NotFoundException("User not found");
    return user;
  }

  // async updateUser(userId: string, dto: UpdateUserDto) {
  //   return this.prisma.user.update({
  //     where: { id: userId },
  //     data: dto,
  //   });
  // }

  // ----------------- TASKER -----------------
  async getAllTaskers() {
    return this.prisma.tasker.findMany({
      where: { status: "APPROVED" },
      include: { user: true, services: true },
      orderBy: { createdAt: "desc" },
    });
  }

  async getAllrejectedTaskers() {
    return this.prisma.tasker.findMany({
      where: { status: "REJECTED" },
      include: { user: true, services: true },
    });
  }

  async getAllPendingTaskers() {
    return this.prisma.tasker.findMany({
      where: { status: "PENDING" },
      include: { user: true, services: true },
    });
  }

  async getTaskerById(taskerId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { id: taskerId },
      include: { user: true, services: true, reviews: true },
    });
    if (!tasker) throw new NotFoundException("Tasker not found");
    return tasker;
  }

  async verifyTasker(taskerId: string) {
    const tasker = await this.getTaskerById(taskerId);

    const [updatedTasker] = await this.prisma.$transaction([
      this.prisma.tasker.update({
        where: { id: taskerId },
        data: {
          status: "APPROVED",
          isVerified: true,
        },
      }),

      this.prisma.user.update({
        where: { id: tasker.userId },
        data: {
          role: "TASKER",
        },
      }),
    ]);

    await this.notificationsService.enqueueNotification({
      userId: tasker.userId,
      type: NotificationType.SERVICE_REQUEST,
      title: "Tasker approved",
      message: "Your tasker profile has been approved.",
      entityType: "TASKER",
      entityId: taskerId,
      data: { taskerId },
    });

    if (tasker.user?.phone) {
      const message = `Hello ${tasker.user.firstName ?? "Tasker"}, your account has been verified. You can now start accepting service requests.`;
      await sendSMS(tasker.user.phone, message);
    }

    await this.aiService.regenerateTaskerAiArtifacts(taskerId);

    return updatedTasker;
  }

  async rejectTasker(taskerId: string) {
    await this.getTaskerById(taskerId);
    return this.prisma.tasker.update({
      where: { id: taskerId },
      data: { status: "REJECTED", isVerified: false },
    });
  }

  async suspendTasker(taskerId: string) {
    await this.getTaskerById(taskerId);
    return this.prisma.tasker.update({
      where: { id: taskerId },
      data: { status: "SUSPENDED", isVerified: false },
    });
  }

  async unsuspendTasker(taskerId: string) {
    await this.getTaskerById(taskerId);
    return this.prisma.tasker.update({
      where: { id: taskerId },
      data: { status: "APPROVED", isVerified: false },
    });
  }

  async updateTasker(taskerId: string, dto: UpdateTaskerDto) {
    await this.getTaskerById(taskerId);
    const updated = await this.prisma.tasker.update({
      where: { id: taskerId },
      data: dto,
    });

    const shouldRegenerateAiArtifacts =
      updated.isVerified &&
      (dto.bio !== undefined ||
        dto.location !== undefined ||
        dto.languages !== undefined ||
        dto.rating !== undefined ||
        dto.totalReviews !== undefined ||
        dto.isVerified === true ||
        dto.status === "APPROVED");

    if (shouldRegenerateAiArtifacts) {
      await this.aiService.regenerateTaskerAiArtifacts(taskerId);
    }

    return updated;
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { tasker: { include: { services: true, reviews: true } } },
    });
    if (!user) throw new NotFoundException("User not found");
    return user;
  }

  async getUserOverviewByUserId(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    const [totalBookings, activeBookings, totalRequests, earningsAggregate] =
      await Promise.all([
        this.prisma.booking.count({
          where: { userId },
        }),
        this.prisma.booking.count({
          where: {
            userId,
            status: {
              in: [
                BookingStatus.AWAITING_PAYMENT,
                BookingStatus.CONFIRMED,
                BookingStatus.IN_PROGRESS,
              ],
            },
          },
        }),
        this.prisma.serviceRequest.count({
          where: { userId },
        }),
        this.prisma.payment.aggregate({
          where: {
            booking: { userId },
            status: { in: this.earningPaymentStatuses },
          },
          _sum: { amount: true },
        }),
      ]);

    return {
      totals: {
        totalBookings,
        activeBookings,
        earnings: earningsAggregate._sum.amount ?? 0,
        totalRequests,
      },
    };
  }

  // ----------------- OFFICERS -----------------
  async createOfficer(dto: CreateOfficerDto) {
    const existingUser = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: dto.email }, ...(dto.phone ? [{ phone: dto.phone }] : [])],
      },
    });

    if (existingUser) {
      throw new BadRequestException(
        "Officer with provided email or phone already exists",
      );
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    return this.prisma.user.create({
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        phone: dto.phone,
        password: hashedPassword,
        role: Role.SYSTEM_ADMIN,
        isVerified: true,
      },
    });
  }

  async getAllOfficers() {
    return this.prisma.user.findMany({
      where: { role: Role.SYSTEM_ADMIN },
      orderBy: { createdAt: "desc" },
    });
  }

  async getOfficerById(officerId: string) {
    const officer = await this.prisma.user.findFirst({
      where: { id: officerId, role: Role.SYSTEM_ADMIN },
    });

    if (!officer) {
      throw new NotFoundException("Officer not found");
    }

    return officer;
  }

 async backfillTaskerEmbeddings(dto: BackfillTaskerEmbeddingsDto = {}) {

    const verifiedOnly = dto.verifiedOnly ?? true;
    const missingOnly = dto.missingOnly ?? true;
    const dryRun = dto.dryRun ?? false;
    const limit = dto.limit ?? 100;

    if (limit < 1 || limit > 500) {
      throw new BadRequestException("limit must be between 1 and 500");
    }

    const taskers = await this.getTaskersForEmbeddingBackfill({
      verifiedOnly,
      missingOnly,
      limit,
    });

    if (dryRun) {
      return {
        processed: 0,
        candidateCount: taskers.length,
        embedded: 0,
        failed: 0,
        skippedUnverified: 0,
        failedTaskerIds: [],
        options: { verifiedOnly, missingOnly, limit, dryRun },
      };
    }

    let processed = 0;
    let embedded = 0;
    let failed = 0;
    let skippedUnverified = 0;
    const failedTaskerIds: string[] = [];

    for (const tasker of taskers) {
      processed += 1;

      if (!tasker.isVerified) {
        skippedUnverified += 1;
        continue;
      }

      try {
        await this.aiService.regenerateTaskerAiArtifacts(tasker.id);
        embedded += 1;
      } catch (error) {
        failed += 1;
        failedTaskerIds.push(tasker.id);
        this.logger.error(
          `Failed to backfill embeddings for tasker ${tasker.id}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    return {
      processed,
      candidateCount: taskers.length,
      embedded,
      failed,
      skippedUnverified,
      failedTaskerIds,
      options: { verifiedOnly, missingOnly, limit, dryRun },
    };
  }

  private async getTaskersForEmbeddingBackfill(params: {
    verifiedOnly: boolean;
    missingOnly: boolean;
    limit: number;
  }): Promise<Pick<Tasker, "id" | "isVerified">[]> {
    const conditions: Prisma.Sql[] = [];

    if (params.verifiedOnly) {
      conditions.push(Prisma.sql`t."isVerified" = true`);
    }

    if (params.missingOnly) {
      conditions.push(Prisma.sql`t."embedding" IS NULL`);
    }

const whereClause = conditions.length
  ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
  : Prisma.empty;

    return this.prisma.$queryRaw<Pick<Tasker, "id" | "isVerified">[]>(
      Prisma.sql`
        SELECT t."id", t."isVerified"
        FROM "Tasker" t
        ${whereClause}
        ORDER BY t."createdAt" ASC
        LIMIT ${params.limit}
      `,
    );
  }
}



