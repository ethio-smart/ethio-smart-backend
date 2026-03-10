import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateTaskerDto } from './dto/create-tasker.dto';
import { NotificationsService } from '../../notifications/notifications.service';
import { NotificationType } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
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
      throw new NotFoundException('Tasker not found');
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
    throw new NotFoundException('User not found');
  }

  return user;
}

async getAllTaskers(page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.tasker.findMany({
        where: {
          availability: true,
          isVerified: true,
        },
        include: {
          user: true,
          services: true,
        },
        skip,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.tasker.count({
        where: {
          availability: true,
          isVerified: true,
        },
      }),
    ]);

    return {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      data,
    };
  }

  async getAllPendingTaskers(page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.tasker.findMany({
        where: {
          status: 'PENDING',
        },
        include: {
          user: true,
          services: true,
        },
        skip,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.tasker.count({
        where: {
          status: 'PENDING',
        },
      }),
    ]);

    return {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      data,
    };
  }

  // async createTasker(userId: string, dto: CreateTaskerDto) {
  //   const user = await this.prisma.user.findUnique({ where: { id: userId } });

  //   if (!user) throw new NotFoundException('User not found');

  //   const existingTasker = await this.prisma.tasker.findUnique({
  //     where: { userId },
  //   });

  //   if (existingTasker) {
  //     throw new BadRequestException('User already has a Tasker profile');
  //   }

  //   return this.prisma.tasker.create({
  //     data: {
  //       userId,
  //       location: dto.location,
  //       bio: dto.bio,
  //       languages: dto.languages,
  //       // isVerified stays false by default
  //     },
  //   });
  // }

  async verifyTasker(taskerId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { id: taskerId },
    });

    if (!tasker) throw new NotFoundException('Tasker not found');

    const updatedTasker = await this.prisma.tasker.update({
      where: { id: taskerId },
      data: {
        isVerified: true,
        status: 'APPROVED', 
      },
    });

    await this.notificationsService.enqueueNotification({
      userId: tasker.userId,
      type: NotificationType.SERVICE_REQUEST,
      title: 'Tasker profile approved',
      message: 'Your tasker request has been verified and approved.',
      data: {
        taskerId,
      },
    });

    return updatedTasker;
  }
}
