import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsArray, IsOptional, IsString } from "class-validator";

export class ResumeProfileDto {
  @ApiProperty({
    description: "Candidate full name",
    example: "Abel Tesfaye",
  })
  @IsString()
  name!: string;

  @ApiProperty({
    description: "Core skills used in resume generation",
    example: ["house wiring", "electrical installation", "breaker repair"],
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  skills!: string[];

  @ApiProperty({
    description: "Years or summary of professional experience",
    example: "5 years",
  })
  @IsString()
  experience!: string;

  @ApiPropertyOptional({
    description: "Notable projects",
    example: [
      "Residential apartment wiring project",
      "Commercial panel installation",
    ],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  projects?: string[];

  @ApiProperty({
    description: "Education details",
    example: "Diploma in Electrical Engineering",
  })
  @IsString()
  education!: string;
}
