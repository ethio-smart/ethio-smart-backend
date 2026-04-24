import { ApiProperty } from "@nestjs/swagger";
import { PriceType } from "@prisma/client";

export type MatchConfidence = "High" | "Medium" | "Low";

export class MatchedTaskerDto {
  @ApiProperty({
    example: "c9f4c8a5-4c3a-4f5b-91d0-3e28e3aef123",
    description: "Tasker ID",
  })
  taskerId!: string;

  @ApiProperty({
    example: "Abel Tesfaye",
    description: "Name of the matched tasker",
  })
  name!: string;

  @ApiProperty({
    example: "",
    description: "Tasker bio",
  })
  bio!: string;

  @ApiProperty({
    example: "",
    description: "Tasker location",
  })
  location!: string;

  @ApiProperty({
    example: "453a47db-d346-467d-a781-be1cff3eec65",
    description: "Matched category ID, when the query resolves to a category",
    nullable: true,
  })
  categoryId!: string | null;

  @ApiProperty({
    example: "Electrician",
    description: "Primary skill of the tasker",
  })
  primarySkill!: string;

  @ApiProperty({
    example: 5,
    description: "Years of experience",
  })
  experienceYears!: number;

  @ApiProperty({
    example: 0.92,
    description: "AI similarity score (0 to 1)",
  })
  similarityScore!: number;

  @ApiProperty({
    example: 4.7,
    description: "Tasker rating",
  })
  rating!: number;

  @ApiProperty({
    example: 112,
    description: "Total number of reviews",
  })
  totalReviews!: number;

  @ApiProperty({
    example: 91.2,
    description: "Completion rate percentage",
  })
  completionRate!: number;

  @ApiProperty({
    example: 30,
    description: "Primary active service price, if available",
    nullable: true,
  })
  price!: number | null;

  @ApiProperty({
    example: "HOURLY",
    enum: ["HOURLY", "DAILY", "WEEKLY", "MONTHLY", "FIXED"],
    description: "Pricing type for the primary active service",
    nullable: true,
  })
  priceType!: PriceType | null;

  @ApiProperty({
    example: "High",
    enum: ["High", "Medium", "Low"],
    description: "Overall confidence level for this match",
  })
  matchConfidence!: MatchConfidence;

  @ApiProperty({
    example: [
      "Matches your request for Electrician",
      "Strong semantic match for your request",
      "Highly rated professional",
    ],
    description: "Top reasons this tasker is recommended",
    type: [String],
  })
  recommendationReasons!: string[];

  @ApiProperty({
    example: ["No customer reviews yet", "New profile with limited feedback"],
    description: "Potential trust or quality caveats to surface to users",
    type: [String],
  })
  trustWarnings!: string[];
}
