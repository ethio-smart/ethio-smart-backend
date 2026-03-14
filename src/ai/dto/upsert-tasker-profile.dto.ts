import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from "class-validator";

export class UpsertTaskerProfileDto {
  @ApiProperty({
    description: "Tasker full name",
    example: "Abel Tesfaye",
  })
  @IsString()
  name!: string;

  @ApiPropertyOptional({
    description: "Tasker bio",
    example: "Reliable electrician specializing in home wiring.",
  })
  @IsOptional()
  @IsString()
  bio?: string;

  @ApiProperty({
    description: "Languages spoken by the tasker",
    example: ["English", "Amharic"],
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  languages!: string[];

  @ApiProperty({
    description: "Services/skills used for semantic matching",
    example: ["House wiring", "Electrical installation"],
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  services!: string[];

  @ApiPropertyOptional({
    description:
      "Current rating. Editable in Swagger, but tasker self-update accepts this only when ALLOW_TASKER_TEST_METRICS_EDIT=true.",
    example: 4.8,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({
    description:
      "Total number of reviews. Editable in Swagger, but tasker self-update accepts this only when ALLOW_TASKER_TEST_METRICS_EDIT=true.",
    example: 126,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  totalReviews?: number;

  @ApiPropertyOptional({
    description:
      "Completion rate in percentage, used for semantic context. Editable in Swagger, but tasker self-update accepts this only when ALLOW_TASKER_TEST_METRICS_EDIT=true.",
    example: 92,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  completionRate?: number;

  @ApiPropertyOptional({
    description: "Tasker location",
    example: "Jimma",
  })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({
    description: "Tasker availability",
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  availability?: boolean;

  @ApiPropertyOptional({
    description:
      "Deprecated toggle. AI resume is generated automatically during profile upsert.",
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  generateAiResume?: boolean;
}
