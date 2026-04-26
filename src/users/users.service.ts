import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { BookingStatus, PaymentStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateTaskerDto } from "./dto/create-tasker.dto";
import { NotificationsService } from "../notifications/notifications.service";
import { NotificationType } from "@prisma/client";
import { AiService } from "../ai/ai.service";

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private aiService: AiService,
  ) {}

  async getTaskerById(taskerId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { id: taskerId },
      include: {
        user: true,
        services: true,
        reviews: true,
      },
    });

    if (!tasker) {
      throw new NotFoundException("Tasker not found");
    }

    return tasker;
  }
async getProfile(userId: string) {
  const user = await this.prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      phone: true,
      firstName: true,
      lastName: true,
      imageurl: true,
      role: true,
      isVerified: true,
      createdAt: true,
      updatedAt: true,
      tasker: {
        include: {
          services: true,
          reviews: true,
        },
      },
    },
  });

  if (!user) {
    throw new NotFoundException("User not found");
  }

  return user; 
}
///taskers list by rating
  async getTaskersByRating (page = 1, limit = 5) {
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.tasker.findMany({
      include: { user: true, services: true },
        skip,
        take: limit,
        orderBy: { rating: 'desc' },
      }),
            this.prisma.tasker.count(),
    ]);
    return {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      data,
    };
  }



  ///create de tasker
async createTasker(userId: string, dto: CreateTaskerDto) {
  const user = await this.prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) throw new NotFoundException("User not found");

  const existingTasker = await this.prisma.tasker.findUnique({
    where: { userId },
  });

  if (existingTasker) {
    throw new BadRequestException(
      "User already has a Tasker profile",
    );
  }

  const createdTasker = await this.prisma.tasker.create({
    data: {
      userId,
      location: dto.location,
      bio: dto.bio,
      languages: dto.languages,
      resumeUrl: dto.resumeUrl,
      bankName: dto.bankName,
      bankAccountNumber: dto.bankAccountNumber,
      nationalIdNumber: dto.nationalIdNumber,
      certifications: dto.certifications,
      proposalVideoUrl: dto.proposalVideoUrl,
      availability: dto.availability,
    },
  });

  const profile =
    await this.buildUpsertProfileDtoFromTasker(createdTasker.id);

  await this.aiService.upsertTaskerProfile(userId, profile);

  return createdTasker;
}


  async uploadCertifications(
    userId: string,
    files: Array<{ filename: string }>,
  ) {
    if (!files.length) {
      throw new BadRequestException("At least one certification file is required");
    }

    const tasker = await this.prisma.tasker.findUnique({
      where: { userId },
      select: { id: true, certifications: true },
    });

    if (!tasker) {
      throw new NotFoundException("Tasker profile not found");
    }

    const uploadedPaths = files.map(
      (file) => `/uploads/certifications/${file.filename}`,
    );
    const mergedCertifications = Array.from(
      new Set([...(tasker.certifications ?? []), ...uploadedPaths]),
    );

    const updatedTasker = await this.prisma.tasker.update({
      where: { id: tasker.id },
      data: { certifications: mergedCertifications },
      select: { id: true, certifications: true },
    });

    return {
      message: "Certifications uploaded successfully",
      uploaded: uploadedPaths,
      certifications: updatedTasker.certifications,
    };
  }

async getTaskersByCategory(categoryId: string) {
  return this.prisma.tasker.findMany({
    where: {
      services: {
        some: {
          categoryId: categoryId,
          isActive: true,
        },
      },
    },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          imageurl: true,
        },
      },
      services: {
        where: {
          categoryId: categoryId,
        },
        include: {
          category: true,
        },
      },
      reviews: true,
    },
  });
}

  async getOverviewByUserId(userId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!tasker) {
      throw new NotFoundException("Tasker profile not found");
    }

    const [totalBookings, activeBookings, totalRequests, earningsAggregate] =
      await Promise.all([
        this.prisma.booking.count({
          where: { taskerId: tasker.id },
        }),
        this.prisma.booking.count({
          where: {
            taskerId: tasker.id,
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
          where: { taskerId: tasker.id },
        }),
        this.prisma.payment.aggregate({
          where: {
            booking: { taskerId: tasker.id },
            status: { in: [PaymentStatus.PAID, PaymentStatus.RELEASED] },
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


  async getUserOverviewByUserId(userId: string) {


    const [totalBookings, activeBookings, totalRequests, earningsAggregate] =
      await Promise.all([
        this.prisma.booking.count({
          where: { userId: userId},
        }),
        this.prisma.booking.count({
          where: {
           userId:userId,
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
          where: { userId: userId },
        }),
        this.prisma.payment.aggregate({
          where: {
            booking: { userId: userId },
            status: { in: [PaymentStatus.PAID, PaymentStatus.RELEASED] },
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

  private async buildUpsertProfileDtoFromTasker(taskerId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { id: taskerId },
      include: {
        user: true,
        services: {
          include: { category: true },
          where: { isActive: true },
        },
      },
    });

    if (!tasker) {
      throw new NotFoundException("Tasker not found");
    }

    const name = `${tasker.user.firstName ?? ""} ${tasker.user.lastName ?? ""}`
      .replace(/\s+/g, " ")
      .trim();

    const serviceTitles = tasker.services
      .map((service) => service.title)
      .filter((value): value is string => Boolean(value));
    const categoryNames = tasker.services
      .map((service) => service.category?.name)
      .filter((value): value is string => Boolean(value));

    return {
      name: name || tasker.user.email,
      bio: tasker.bio ?? undefined,
      location: tasker.location ?? undefined,
      languages: tasker.languages ?? [],
      services: Array.from(new Set([...serviceTitles, ...categoryNames])),
      rating: tasker.rating,
      totalReviews: tasker.totalReviews,
      completionRate: 0,
      generateAiResume: true,
    };
  }
}
