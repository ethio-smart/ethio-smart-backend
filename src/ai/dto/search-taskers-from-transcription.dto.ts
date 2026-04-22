import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
} from "class-validator";

export enum OriginalLanguageCode {
  AM = "am",
  AMH = "amh",
  OM = "om",
  TI = "ti",
  SO = "so",
  SID = "sid",
  EN = "en",
}

export class SearchTaskersFromTranscriptionDto {
  @ApiProperty({
    enum: OriginalLanguageCode,
    example: OriginalLanguageCode.OM,
    description: "Original language of the manually entered text",
  })
  @IsEnum(OriginalLanguageCode)
  originalLanguage!: OriginalLanguageCode;

  @ApiProperty({
    example: "mana keessaa electrician barbaada",
    description: "Manually entered text to translate into English and search",
  })
  @IsString()
  transcription!: string;

  @ApiPropertyOptional({
    example: "Jimma",
    description: "Preferred service location",
  })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({
    example: 10,
    description: "Maximum number of taskers to return",
  })
  @IsOptional()
  @IsNumber()
  limit?: number;

  @ApiPropertyOptional({
    example: true,
    description: "Filter by current availability",
  })
  @IsOptional()
  @IsBoolean()
  availability?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: "When true, only include verified taskers",
  })
  @IsOptional()
  @IsBoolean()
  verifiedOnly?: boolean;

  @ApiPropertyOptional({
    example: 4,
    description: "Minimum rating",
  })
  @IsOptional()
  @IsNumber()
  minRating?: number;

  @ApiPropertyOptional({
    example: 80,
    description: "Minimum completion rate (percentage)",
  })
  @IsOptional()
  @IsNumber()
  minCompletionRate?: number;

  @ApiPropertyOptional({
    example: 20,
    description: "Minimum hourly price",
  })
  @IsOptional()
  @IsNumber()
  minPricePerHour?: number;

  @ApiPropertyOptional({
    example: 80,
    description: "Maximum hourly price",
  })
  @IsOptional()
  @IsNumber()
  maxPricePerHour?: number;
}
