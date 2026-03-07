import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { EmbeddingsService } from "./embeddings/embeddings.service";
import { CreateTaskerProfileDto } from "./dto/create-tasker-profile.dto";
import { SearchTaskerDto } from "./dto/search-tasker.dto";
import { MatchedTaskerDto } from "./dto/match-tasker.dto";

type TaskerWithRelations = Prisma.TaskerGetPayload<{
  include: {
    user: true;
    services: {
      include: { category: true };
    };
  };
}>;

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddingsService: EmbeddingsService,
  ) {}

  async semanticSearchTaskers(
    dto: SearchTaskerDto,
  ): Promise<MatchedTaskerDto[]> {
    const limit = dto.limit ?? 10;
    const queryEmbedding = await this.embeddingsService.generateEmbedding(
      dto.query,
    );
    const taskers = await this.getSearchableTaskers(dto.location);

    const scored = await this.rankTaskers(taskers, queryEmbedding);
    return scored.slice(0, limit);
  }

  async matchTaskersFromProfile(
    profile: CreateTaskerProfileDto,
    limit = 10,
  ): Promise<MatchedTaskerDto[]> {
    const profileText = this.buildProfileText(profile);
    const profileEmbedding =
      await this.embeddingsService.generateEmbedding(profileText);

    const taskers = await this.getSearchableTaskers(profile.location);
    const scored = await this.rankTaskers(taskers, profileEmbedding);

    return scored.slice(0, limit);
  }

  private async getSearchableTaskers(location?: string) {
    return this.prisma.tasker.findMany({
      where: {
        availability: true,
        isVerified: true,
        ...(location
          ? {
              OR: [
                { location: { contains: location, mode: "insensitive" } },
                {
                  user: {
                    OR: [
                      {
                        firstName: { contains: location, mode: "insensitive" },
                      },
                      { lastName: { contains: location, mode: "insensitive" } },
                    ],
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        user: true,
        services: {
          where: { isActive: true },
          include: { category: true },
        },
      },
    });
  }

  private async rankTaskers(
    taskers: TaskerWithRelations[],
    queryEmbedding: number[],
  ): Promise<MatchedTaskerDto[]> {
    const docs = taskers.map((tasker) => this.buildTaskerDocument(tasker));
    const embeddings = await Promise.all(
      docs.map((doc) => this.embeddingsService.generateEmbedding(doc)),
    );

    return taskers
      .map((tasker, index) => {
        const similarity = this.cosineSimilarity(
          queryEmbedding,
          embeddings[index],
        );
        const yearsOnPlatform = this.calculateExperienceYears(tasker.createdAt);
        const primarySkill =
          tasker.services[0]?.category?.name ??
          tasker.services[0]?.title ??
          "General";

        return {
          taskerId: tasker.id,
          name: `${tasker.user.firstName} ${tasker.user.lastName}`.trim(),
          primarySkill,
          experienceYears: yearsOnPlatform,
          similarityScore: Number(similarity.toFixed(4)),
        } satisfies MatchedTaskerDto;
      })
      .sort((a, b) => b.similarityScore - a.similarityScore);
  }

  private buildTaskerDocument(tasker: TaskerWithRelations): string {
    const fullName = `${tasker.user.firstName} ${tasker.user.lastName}`.trim();
    const languageText = tasker.languages.join(" ");
    const serviceText = tasker.services
      .map((service) => {
        const category = service.category?.name ?? "";
        return `${service.title} ${service.description} ${category}`.trim();
      })
      .join(" ");

    return [
      fullName,
      tasker.bio ?? "",
      tasker.location ?? "",
      languageText,
      serviceText,
    ]
      .join(" ")
      .trim();
  }

  private buildProfileText(profile: CreateTaskerProfileDto): string {
    return [
      profile.name,
      profile.profession,
      profile.skills.join(" "),
      profile.experience,
      profile.location,
      profile.bio,
    ]
      .join(" ")
      .trim();
  }

  private calculateExperienceYears(createdAt: Date): number {
    const diffMs = Date.now() - createdAt.getTime();
    const yearMs = 1000 * 60 * 60 * 24 * 365;
    return Math.max(0, Math.floor(diffMs / yearMs));
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length || a.length === 0) {
      return 0;
    }

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    if (!denominator) {
      return 0;
    }

    return dot / denominator;
  }
}
