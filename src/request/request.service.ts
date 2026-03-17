import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateRequestDto } from './dto/create-request.dto';

@Injectable()
export class RequestService {
  constructor(private prisma: PrismaService) {}

  // POST /requests
  async createRequest(userId: string, dto: CreateRequestDto) {
  const category = await this.prisma.category.findUnique({
    where: { id: dto.categoryId },
  });

  if (!category) {
    throw new BadRequestException('Invalid categoryId');
  }

  return this.prisma.serviceRequest.create({
    data: {
      userId,           
      description: dto.description,
      budget: dto.budget,
      location: dto.location,
      preferedDate: dto.preferedDate,
      categoryId: dto.categoryId,
      dynamicData: dto.dynamicData,
    },
  });
}


// GET /requests?status=&categoryId=
async browse(params: {
  status?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED';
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
      orderBy: { createdAt: 'desc' },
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

    if (!request) throw new NotFoundException('Request not found');

    if (request.userId !== userId) {
      throw new ForbiddenException('You can only cancel your own request');
    }

    if (request.status !== 'PENDING') {
      throw new BadRequestException('Only pending requests can be cancelled');
    }

    return this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: { status: 'CANCELLED' },
    });
  }

  async getIncomingRequests(userId: string) {
  const tasker = await this.prisma.tasker.findUnique({
    where: { userId },
  });

  if (!tasker) {
    throw new NotFoundException('Tasker profile not found');
  }

  return this.prisma.serviceRequest.findMany({
    where: {
      taskerId: tasker.id,
    },
    include: {
      user: true,
      category: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}

}
