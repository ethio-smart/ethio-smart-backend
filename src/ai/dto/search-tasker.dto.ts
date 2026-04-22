import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
} from "class-validator";
import { OriginalLanguageCode } from "./search-taskers-from-transcription.dto";

export class SearchTaskerDto {
  @ApiProperty({
    example: "Fix house electrical wiring",
    description:
      "Search query describing the service needed, or transcribed text to translate when originalLanguage is provided",
  })
  @IsString()
  query!: string;

  @ApiPropertyOptional({
    enum: OriginalLanguageCode,
    example: OriginalLanguageCode.OM,
    description:
      "Original language of the query text. Use om or amh when the query is in Afan Oromo or Amharic.",
  })
  @IsOptional()
  @IsEnum(OriginalLanguageCode)
  originalLanguage?: OriginalLanguageCode;

  @ApiProperty({
    example: "Jimma",
    description: "Preferred service location",
    required: false,
  })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiProperty({
    example: 10,
    description: "Maximum number of taskers to return",
    required: false,
  })
  @IsOptional()
  @IsNumber()
  limit?: number;

  @ApiProperty({
    example: true,
    description: "Filter by current availability",
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  availability?: boolean;

  @ApiProperty({
    example: true,
    description:
      "When true, only include verified taskers. Set false to include unverified taskers.",
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  verifiedOnly?: boolean;

  @ApiProperty({
    example: 4,
    description: "Minimum rating",
    required: false,
  })
  @IsOptional()
  @IsNumber()
  minRating?: number;

  @ApiProperty({
    example: 80,
    description: "Minimum completion rate (percentage)",
    required: false,
  })
  @IsOptional()
  @IsNumber()
  minCompletionRate?: number;

  @ApiProperty({
    example: 20,
    description: "Minimum hourly price",
    required: false,
  })
  @IsOptional()
  @IsNumber()
  minPricePerHour?: number;

  @ApiProperty({
    example: 80,
    description: "Maximum hourly price",
    required: false,
  })
  @IsOptional()
  @IsNumber()
  maxPricePerHour?: number;
}
