import { ApiProperty } from "@nestjs/swagger";
import { IsOptional, IsString, IsNumber } from "class-validator";

export class SearchTaskerDto {
  @ApiProperty({
    example: "Fix house electrical wiring",
    description: "Search query describing the service needed",
  })
  @IsString()
  query!: string;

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
}
