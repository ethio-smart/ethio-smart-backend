import {
  IsString,
  IsEmail,
  IsOptional,
  MinLength,
  IsEnum,
  IsArray,
} from "class-validator";
import { Role } from "@prisma/client";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class RegisterDto {
  @ApiProperty({
    example: "Abel",
    description: "User first name",
  })
  @IsString()
  firstName!: string;

  @ApiProperty({
    example: "Tesfaye",
    description: "User last name",
  })
  @IsString()
  lastName!: string;

  @ApiProperty({
    example: "abel.tesfaye@example.com",
    description: "Unique email used for login",
  })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({
    example: "+251911223344",
    description: "Optional phone number used for login",
  })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({
    example: "StrongPass123",
    description: "Password with at least 8 characters",
    minLength: 8,
  })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional({
    enum: Role,
    example: Role.USER,
    description: "User role. Defaults to USER when omitted",
  })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  // Optional Tasker onboarding fields (since your schema supports it)
  @ApiPropertyOptional({
    example: "Certified electrician with 5 years of field work.",
    description: "Optional tasker bio during onboarding",
  })
  @IsOptional()
  @IsString()
  bio?: string;

  @ApiPropertyOptional({
    example: "Addis Ababa",
    description: "Optional preferred working location",
  })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({
    type: [String],
    example: ["Amharic", "English"],
    description: "Optional list of spoken languages",
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languages?: string[];
}
