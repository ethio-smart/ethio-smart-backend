import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from "class-validator";

export class ExecutePayoutDto {
  /**
   * The customer payment we are settling. A Payout is 1:1 with Payment.
   */
  @IsString()
  @IsNotEmpty()
  paymentId!: string;

  /**
   * Chapa transfer fields.
   * If `accountNumber` is omitted, we will try to use Tasker.bankAccountNumber.
   */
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

  /**
   * Override commission. If omitted, uses PLATFORM_FEE_PERCENT (default 10).
   */
  @IsOptional()
  @IsNumber()
  @Min(0)
  platformFeePercent?: number;
}

