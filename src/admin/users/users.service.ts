import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { UpdateTaskerDto } from './dto/update-tasker.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { NotificationsService } from '../../notifications/notifications.service';
import { NotificationType } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  // ----------------- USER -----------------
  async getAllUsers() {
    return this.prisma.user.findMany({
      include: { tasker: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getUserById(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { tasker: true },
    });
    if (!user) throw new NotFoundException('User not found');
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
      include: { user: true, services: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getAllPendingTaskers() {
    return this.prisma.tasker.findMany({
      where: { status: 'PENDING' },
      include: { user: true, services: true },
    });
  }

  async getTaskerById(taskerId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { id: taskerId },
      include: { user: true, services: true, reviews: true },
    });
    if (!tasker) throw new NotFoundException('Tasker not found');
    return tasker;
  }

async verifyTasker(taskerId: string) {
  const tasker = await this.getTaskerById(taskerId);
console.log("helo");

  const [updatedTasker] = await this.prisma.$transaction([
    this.prisma.tasker.update({
      where: { id: taskerId },
      data: {
        status: 'APPROVED',
        isVerified: true,
      },
    }),

    this.prisma.user.update({
      where: { id: tasker.userId },
      data: {
        role: 'TASKER',
      },
    }),
  ]);
console.log("hello");

  await this.notificationsService.enqueueNotification({
    userId: tasker.userId,
    type: NotificationType.SERVICE_REQUEST,
    title: 'Tasker approved',
    message: 'Your tasker profile has been approved.',
    data: { taskerId },
  });
console.log("helllo");

  return updatedTasker;
}

  async rejectTasker(taskerId: string) {
    await this.getTaskerById(taskerId);
    return this.prisma.tasker.update({
      where: { id: taskerId },
      data: { status: 'REJECTED', isVerified: false },
    });
  }

  async suspendTasker(taskerId: string) {
    await this.getTaskerById(taskerId);
    return this.prisma.tasker.update({
      where: { id: taskerId },
      data: { status: 'SUSPENDED', isVerified: false },
    });
  }

    async unsuspendTasker(taskerId: string) {
    await this.getTaskerById(taskerId);
    return this.prisma.tasker.update({
      where: { id: taskerId },
      data: { status: 'APPROVED', isVerified: false },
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
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
