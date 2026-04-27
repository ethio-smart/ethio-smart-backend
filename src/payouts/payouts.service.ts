import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CreatePayoutDto } from "./dto/create-payout.dto";
import { UpdatePayoutDto } from "./dto/update-payout.dto";

@Injectable()
export class PayoutsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePayoutDto) {
    const processedAtDate = dto.processedAt ? new Date(dto.processedAt) : undefined;
    if (dto.processedAt && Number.isNaN(processedAtDate?.getTime())) {
      throw new BadRequestException("processedAt must be a valid ISO date string");
    }

    const created = await this.prisma.payout.create({
      data: {
        totalAmount: dto.totalAmount,
        platformFee: dto.platformFee,
        taskerAmount: dto.taskerAmount,
        taskerId: dto.taskerId,
        paymentId: dto.paymentId,
        status: dto.status,
        providerRef: dto.providerRef,
        processedAt: processedAtDate,
      },
      include: {
        tasker: true,
        payment: true,
      },
    });

    if (dto.taskCompletionId) {
      await this.prisma.taskCompletion.update({
        where: { id: dto.taskCompletionId },
        data: { payoutId: created.id },
      });
    }

    return created;
  }

  async findAll() {
    return this.prisma.payout.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        tasker: true,
        payment: true,
        taskCompletion: true,
      },
    });
  }

  async findOne(id: string) {
    const payout = await this.prisma.payout.findUnique({
      where: { id },
      include: {
        tasker: true,
        payment: true,
        taskCompletion: true,
      },
    });

    if (!payout) {
      throw new NotFoundException("Payout not found");
    }

    return payout;
  }

  async update(id: string, dto: UpdatePayoutDto) {
    const processedAtDate = dto.processedAt ? new Date(dto.processedAt) : undefined;
    if (dto.processedAt && Number.isNaN(processedAtDate?.getTime())) {
      throw new BadRequestException("processedAt must be a valid ISO date string");
    }

    await this.findOne(id);

    return this.prisma.payout.update({
      where: { id },
      data: {
        totalAmount: dto.totalAmount,
        platformFee: dto.platformFee,
        taskerAmount: dto.taskerAmount,
        taskerId: dto.taskerId,
        paymentId: dto.paymentId,
        status: dto.status,
        providerRef: dto.providerRef,
        processedAt: processedAtDate,
      },
      include: {
        tasker: true,
        payment: true,
        taskCompletion: true,
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.payout.delete({ where: { id } });
  }
}

