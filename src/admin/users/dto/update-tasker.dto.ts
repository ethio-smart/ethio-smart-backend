import { IsOptional, IsString, IsBoolean, IsNumber, IsEnum, IsArray } from 'class-validator';
import { TaskerStatus } from '@prisma/client'; // or your enum

export class UpdateTaskerDto {
  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  bio?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languages?: string[];

  @IsOptional()
  @IsString()
  resumeUrl?: string;

  @IsOptional()
  @IsBoolean()
  availability?: boolean;

  @IsOptional()
  @IsNumber()
  rating?: number;

  @IsOptional()
  @IsNumber()
  totalReviews?: number;

  @IsOptional()
  @IsNumber()
  totalEarnings?: number;

  @IsOptional()
  @IsEnum(TaskerStatus)
  status?: TaskerStatus;

  @IsOptional()
  @IsBoolean()
  isVerified?: boolean;
}
