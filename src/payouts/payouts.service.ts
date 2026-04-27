import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PayoutStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreatePayoutDto } from "./dto/create-payout.dto";
import { ExecutePayoutDto } from "./dto/execute-payout.dto";
import { UpdatePayoutDto } from "./dto/update-payout.dto";
import { ChapaTransfersService } from "./providers/chapa-transfers.service";

@Injectable()
export class PayoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chapaTransfers: ChapaTransfersService,
  ) {}

  private round2(n: number) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  private resolveFeePercent(override?: number) {
    if (override !== undefined && override !== null) return override;
    const env = process.env.PLATFORM_FEE_PERCENT;
    const parsed = env ? Number(env) : NaN;
    return Number.isFinite(parsed) ? parsed : 10;
  }

  async execute(dto: ExecutePayoutDto) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: dto.paymentId },
      include: {
        Payout: true,
        booking: {
          include: {
            tasker: { include: { user: true } },
          },
        },
      },
    });

    if (!payment) throw new NotFoundException("Payment not found");
    if (payment.Payout) {
      throw new BadRequestException("Payout already exists for this payment");
    }
    if (payment.status !== "PAID") {
      throw new BadRequestException("Only PAID payments can be paid out");
    }

    const booking = payment.booking;
    if (!booking) {
      throw new BadRequestException("Payment is not linked to a booking");
    }
    if (booking.status !== "COMPLETED") {
      throw new BadRequestException("Only COMPLETED bookings can be paid out");
    }

    const tasker = booking.tasker;
    if (!tasker) throw new BadRequestException("Booking has no tasker");

    const feePercent = this.resolveFeePercent(dto.platformFeePercent);
    const totalAmount = this.round2(payment.amount);
    const platformFee = this.round2((totalAmount * feePercent) / 100);
    const taskerAmount = this.round2(totalAmount - platformFee);

    if (taskerAmount <= 0) {
      throw new BadRequestException("Calculated taskerAmount must be > 0");
    }

    const accountNumber = dto.accountNumber ?? tasker.bankAccountNumber ?? undefined;
    if (!accountNumber) {
      throw new BadRequestException(
        "Missing accountNumber (provide it or set Tasker.bankAccountNumber)",
      );
    }

    const accountName =
      dto.accountName ??
      (tasker.user ? `${tasker.user.firstName} ${tasker.user.lastName}` : undefined);

    // Create the payout first, then initiate transfer.
    // If transfer fails, we mark payout FAILED and keep the record for auditability.
    const payout = await this.prisma.payout.create({
      data: {
        totalAmount,
        platformFee,
        taskerAmount,
        taskerId: tasker.id,
        paymentId: payment.id,
        status: PayoutStatus.PROCESSING,
        processedAt: new Date(),
      },
      include: { tasker: true, payment: true, taskCompletion: true },
    });

    try {
      const configuredBankCode =
        process.env.CHAPA_PAYOUT_BANK_CODE ||
        process.env.CHAPA_CBE_BANK_CODE ||
        "CBE";

      let bankCodeToUse: string | number = configuredBankCode;
      if (configuredBankCode.toUpperCase() === "CBE") {
        // Chapa requires numeric bank_code. Resolve it from /banks.
        const banksPayload = await this.chapaTransfers.listBanks();
        const banks: any[] = Array.isArray(banksPayload?.data)
          ? banksPayload.data
          : Array.isArray(banksPayload)
            ? banksPayload
            : [];

        const cbe = banks.find((b) => {
          const name = String(b?.name ?? "").toLowerCase();
          return name.includes("commercial bank of ethiopia") || name === "cbe";
        });

        const resolved = cbe?.bank_code ?? cbe?.code ?? cbe?.id;
        if (resolved === undefined || resolved === null || resolved === "") {
          throw new BadRequestException(
            "Could not resolve CBE bank_code from Chapa /banks. Set CHAPA_PAYOUT_BANK_CODE to the numeric bank code.",
          );
        }
        bankCodeToUse = resolved;
      }

      const transfer = await this.chapaTransfers.initiateTransfer({
        account_number: accountNumber,
        bank_code: bankCodeToUse,
        amount: taskerAmount,
        account_name: accountName,
        currency: "ETB",
        reference: payout.id, // stable idempotent-ish reference on our side
      });

      const providerRef =
        transfer?.data?.reference ??
        transfer?.data?.tx_ref ??
        transfer?.data?.id ??
        payout.id;

      return this.prisma.payout.update({
        where: { id: payout.id },
        data: {
          providerRef: String(providerRef),
          // Keep PROCESSING until verified; some transfers are async/pending.
        },
        include: { tasker: true, payment: true, taskCompletion: true },
      });
    } catch (err: any) {
      await this.prisma.payout.update({
        where: { id: payout.id },
        data: { status: PayoutStatus.FAILED },
      });
      const providerDetails =
        err?.response?.data !== undefined
          ? ` Provider response: ${JSON.stringify(err.response.data)}`
          : "";
      throw new BadRequestException(
        `Failed to initiate payout transfer: ${err?.message ?? "unknown error"}.${providerDetails}`,
      );
    }
  }

  async verify(payoutId: string) {
    const payout = await this.prisma.payout.findUnique({
      where: { id: payoutId },
      include: { payment: true, tasker: true, taskCompletion: true },
    });
    if (!payout) throw new NotFoundException("Payout not found");
    if (!payout.providerRef) {
      throw new BadRequestException("Payout has no providerRef to verify");
    }

    const verification = await this.chapaTransfers.verifyTransfer(payout.providerRef);
    const statusRaw: string | undefined =
      verification?.data?.status ?? verification?.status ?? verification?.data?.transfer_status;
    const normalized = (statusRaw ?? "").toLowerCase();

    const nextStatus =
      normalized === "success" || normalized === "paid" || normalized === "completed"
        ? PayoutStatus.PAID
        : normalized === "failed" || normalized === "cancelled"
          ? PayoutStatus.FAILED
          : PayoutStatus.PROCESSING;

    return this.prisma.payout.update({
      where: { id: payout.id },
      data: {
        status: nextStatus,
        processedAt: new Date(),
      },
      include: { payment: true, tasker: true, taskCompletion: true },
    });
  }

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

