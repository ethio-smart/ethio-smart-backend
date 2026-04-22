import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateServiceDto } from "./dto/create-service.dto";
import { UpdateServiceDto } from "./dto/update-service.dto";
import { AiService } from "../ai/ai.service";

@Injectable()
export class ServicesService {
  constructor(
    private prisma: PrismaService,
    private aiService: AiService,
  ) {}

  async createService(userId: string, dto: CreateServiceDto) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { userId },
    });

    if (!tasker) throw new NotFoundException("Tasker profile not found");

    if (!tasker.isVerified) {
      throw new BadRequestException(
        "Tasker must be verified before adding services",
      );
    }

    const createdService = await this.prisma.service.create({
      data: {
        title: dto.title,
        description: dto.description,
        price: dto.price,
        priceType: dto.priceType,
        categoryId: dto.categoryId,
        taskerId: tasker.id,
      },
    });

    await this.aiService.regenerateTaskerAiArtifacts(tasker.id);

    return createdService;
  }

  async getAllServices(page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.service.findMany({
        where: { isActive: true },
        include: {
          tasker: {
            include: { user: true },
          },
          category: true,
        },
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.service.count({
        where: { isActive: true },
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

  async getServicesByTasker(userId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: {
        userId,
        isVerified: true,
      },
    });
    if (!tasker) {
      throw new BadRequestException("Invalid tasker");
    }

    return this.prisma.service.findMany({
      where: {
        taskerId: tasker.id,
      },
    });
  }

  async updateService(serviceId: string, dto: UpdateServiceDto) {
    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
    });

    if (!service) throw new NotFoundException("Service not found");

    const updatedService = await this.prisma.service.update({
      where: { id: serviceId },
      data: dto,
    });

    await this.aiService.regenerateTaskerAiArtifacts(service.taskerId);
    return updatedService;
  }

  async deactivateService(serviceId: string) {
    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
    });

    if (!service) throw new NotFoundException("Service not found");

    const deactivatedService = await this.prisma.service.update({
      where: { id: serviceId },
      data: { isActive: false },
    });

    await this.aiService.regenerateTaskerAiArtifacts(service.taskerId);
    return deactivatedService;
  }
  async activateService(serviceId: string) {
    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
    });

    if (!service) throw new NotFoundException("Service not found");

    const activatedService = await this.prisma.service.update({
      where: { id: serviceId },
      data: { isActive: true },
    });

    await this.aiService.regenerateTaskerAiArtifacts(service.taskerId);

    return activatedService;
  }
}
