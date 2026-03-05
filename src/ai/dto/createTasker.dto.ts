import { ApiProperty } from "@nestjs/swagger";
import { IsArray, IsString } from "class-validator";

export class CreateTaskerProfileDto {
  @ApiProperty({
    description: "Tasker full name",
    example: "Abel Tesfaye",
  })
  @IsString()
  name!: string;

  @ApiProperty({
    description: "Primary trade or profession",
    example: "Electrician",
  })
  @IsString()
  profession!: string;

  @ApiProperty({
    description: "List of practical skills",
    example: [
      "house wiring",
      "circuit breaker repair",
      "electrical installation",
    ],
  })
  @IsArray()
  skills!: string[];

  @ApiProperty({
    description: "Years of work experience",
    example: "5 years",
  })
  @IsString()
  experience!: string;

  @ApiProperty({
    description: "City or area where the tasker works",
    example: "Jimma",
  })
  @IsString()
  location!: string;

  @ApiProperty({
    description: "Optional description of services",
    example: "Available for home electrical repair and installation",
  })
  @IsString()
  bio!: string;
}
