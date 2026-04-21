import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTaskerDto } from './dto/create-tasker.dto';
import { NotificationsService } from '../notifications/notifications.service';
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
      resumeUrl: dto.resumeUrl,
      bankName: dto.bankName,
      bankAccountNumber: dto.bankAccountNumber,
      nationalIdNumber: dto.nationalIdNumber,
      certifications: dto.certifications,
      proposalVideoUrl: dto.proposalVideoUrl,
      availability: dto.availability,
    },
  });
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


}
