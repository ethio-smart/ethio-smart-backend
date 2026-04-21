import { IsBoolean, IsInt, IsOptional, Max, Min } from "class-validator";

export class BackfillTaskerEmbeddingsDto {
  @IsOptional()
  @IsBoolean()
  verifiedOnly?: boolean = true;

  @IsOptional()
  @IsBoolean()
  missingOnly?: boolean = true;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number = 100;

  @IsOptional()
  @IsBoolean()
  dryRun?: boolean = false;
}
