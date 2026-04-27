import { PayoutStatus } from "@prisma/client";
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
} from "class-validator";

export class CreatePayoutDto {
  @IsNumber()
  totalAmount!: number;

  @IsNumber()
  platformFee!: number;

  @IsNumber()
  taskerAmount!: number;

  @IsUUID()
  taskerId!: string;

  @IsUUID()
  paymentId!: string;

  @IsOptional()
  @IsEnum(PayoutStatus)
  status?: PayoutStatus;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  providerRef?: string;

  /**
   * Optional convenience link: if provided, we will set TaskCompletion.payoutId
   * to the created payout's id.
   */
  @IsOptional()
  @IsUUID()
  taskCompletionId?: string;

  /**
   * ISO date string (e.g. 2026-04-27T12:00:00.000Z)
   */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  processedAt?: string;
}

