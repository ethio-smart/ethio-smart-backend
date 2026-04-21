import { IsDateString, IsOptional } from 'class-validator';

export class UpdateBookingDateDto {
  @IsOptional()
  @IsDateString()
  preferedDate?: string;
}
