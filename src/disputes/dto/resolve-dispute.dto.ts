import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export enum DisputeResolutionType {
  FULL_REFUND = 'FULL_REFUND',
  PARTIAL_REFUND = 'PARTIAL_REFUND',
  NO_REFUND = 'NO_REFUND',
}

export class ResolveDisputeDto {
  @IsEnum(DisputeResolutionType)
  resolution: DisputeResolutionType;

  @IsOptional()
  @IsNumber()
  @Min(0)
  refundAmount?: number;

  @IsOptional()
  @IsString()
  resolutionNote?: string;
}

