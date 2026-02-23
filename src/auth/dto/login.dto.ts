import { IsString, MinLength, IsEmail, IsOptional } from 'class-validator';

export class LoginDto {

  @IsString()
  identifier: string;

  @IsString()
  @MinLength(8)
  password: string;
}