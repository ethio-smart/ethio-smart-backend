import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../../prisma/prisma.service";
import { UpdateTaskerDto } from "./dto/update-tasker.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { NotificationsService } from "../../notifications/notifications.service";
import { NotificationType } from "@prisma/client";
import { AiService } from "../../ai/ai.service";

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private aiService: AiService,
  ) {}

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

  async updateUser(userId: string, dto: UpdateUserDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: dto,
    });
  }

  // ----------------- TASKER -----------------
  async getAllTaskers() {
    return this.prisma.tasker.findMany({
      include: { user: true, services: true },
      orderBy: { createdAt: "desc" },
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
    const updated = await this.prisma.tasker.update({
      where: { id: taskerId },
      data: { status: "APPROVED", isVerified: true },
    });

    const profile = await this.buildUpsertProfileDtoFromTasker(taskerId);
    await this.aiService.upsertTaskerProfile(tasker.userId, profile);

    await this.notificationsService.enqueueNotification({
      userId: tasker.userId,
      type: NotificationType.SERVICE_REQUEST,
      title: "Tasker approved",
      message: "Your tasker profile has been approved.",
      data: { taskerId },
    });

    return updated;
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

  async updateTasker(taskerId: string, dto: UpdateTaskerDto) {
    await this.getTaskerById(taskerId);
    return this.prisma.tasker.update({
      where: { id: taskerId },
      data: dto,
    });
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { tasker: { include: { services: true, reviews: true } } },
    });
    if (!user) throw new NotFoundException("User not found");
    return user;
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
