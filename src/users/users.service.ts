import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTaskerDto } from './dto/create-tasker.dto';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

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

  async createTasker(userId: string, dto: CreateTaskerDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) throw new NotFoundException('User not found');

    const existingTasker = await this.prisma.tasker.findUnique({
      where: { userId },
    });

    if (existingTasker) {
      throw new BadRequestException('User already has a Tasker profile');
    }

    return this.prisma.tasker.create({
      data: {
        userId,
        location: dto.location,
        bio: dto.bio,
        languages: dto.languages,
        // isVerified stays false by default
      },
    });
  }

  async verifyTasker(taskerId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { id: taskerId },
    });

    if (!tasker) throw new NotFoundException('Tasker not found');

    return this.prisma.tasker.update({
      where: { id: taskerId },
      data: {
        isVerified: true,
        status: 'APPROVED', 
      },
    });
  }
}
