import { ApiProperty } from "@nestjs/swagger";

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
}
