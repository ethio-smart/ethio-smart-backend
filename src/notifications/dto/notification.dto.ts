import { IsEnum, IsOptional, IsString } from 'class-validator';
import { DevicePlatform, NotificationType } from '@prisma/client';

export class RegisterDeviceTokenDto {
  @IsString()
  token: string;

  @IsEnum(DevicePlatform)
  platform: DevicePlatform;
}

export class SendNotificationDto {
  @IsString()
  userId: string;

  @IsString()
  title: string;

  @IsString()
  message: string;

  @IsEnum(NotificationType)
  type: NotificationType;

  @IsOptional()
  data?: Record<string, string>;
}