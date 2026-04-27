import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from "class-validator";

export class ExecuteBookingPayoutDto {
  @IsString()
  @IsNotEmpty()
  bankCode!: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  accountNumber?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  accountName?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  platformFeePercent?: number;
}

