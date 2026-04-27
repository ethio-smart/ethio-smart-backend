import { PayoutStatus } from "@prisma/client";
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID } from "class-validator";

export class UpdatePayoutDto {
  @IsOptional()
  @IsNumber()
  totalAmount?: number;

  @IsOptional()
  @IsNumber()
  platformFee?: number;

  @IsOptional()
  @IsNumber()
  taskerAmount?: number;

  @IsOptional()
  @IsUUID()
  taskerId?: string;

  @IsOptional()
  @IsUUID()
  paymentId?: string;

  @IsOptional()
  @IsEnum(PayoutStatus)
  status?: PayoutStatus;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  providerRef?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  processedAt?: string;
}

