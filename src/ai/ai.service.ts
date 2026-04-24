import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { PriceType, Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { EmbeddingsService } from "./embeddings/embeddings.service";
import { ResumeService } from "./resume/resume.service";
import { CreateTaskerProfileDto } from "./dto/create-tasker-profile.dto";
import { SearchTaskersFromTranscriptionDto } from "./dto/search-taskers-from-transcription.dto";
import { IAiProvider } from "./interfaces/ai.interface";
import { SearchTaskerDto } from "./dto/search-tasker.dto";
import { MatchConfidence, MatchedTaskerDto } from "./dto/match-tasker.dto";
import { UpsertTaskerProfileDto } from "./dto/upsert-tasker-profile.dto";

type SemanticTaskerRow = {
  taskerId: string;
  name: string;
  bio: string;
  location: string;
  categoryId: string | null;
  primarySkill: string;
  experienceYears: number;
  similarityScore: number;
  rating: number;
  totalReviews: number;
  completionRate: number;
  price: number | null;
  priceType: PriceType | null;
};

type TaskerExplanation = {
  matchConfidence: MatchConfidence;
  recommendationReasons: string[];
  trustWarnings: string[];
};

type PriceFilters = {
  minPricePerHour?: number;
  maxPricePerHour?: number;
};

type ResolvedCategory = {
  id: string;
  name: string;
  description: string | null;
};

export type UpsertTaskerProfileResult = {
  taskerId: string;
  userId: string;
  embeddingDimensions: number;
  aiResume: string | null;
};

export type BackfillTaskerAiArtifactsResult = UpsertTaskerProfileResult;

export type SearchTaskersFromTranscriptionResult = {
  translatedQuery: string;
  results: MatchedTaskerDto[];
};

export type SemanticSearchTaskersResult = {
  originalQuery: string;
  translatedQuery: string;
  results: MatchedTaskerDto[];
};

type UpsertTaskerProfileOptions = {
  // Set false to update profile fields without regenerating AI artifacts.
  generateAiArtifacts?: boolean;
};

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly upsertTxMaxAttempts = 2;
  private readonly searchQueryMaxAttempts = 2;

  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddingsService: EmbeddingsService,
    private readonly resumeService: ResumeService,
    @Inject("AI_SERVICE") private readonly aiProvider: IAiProvider,
  ) {}

  async upsertTaskerProfile(
    userId: string,
    dto: UpsertTaskerProfileDto,
    options: UpsertTaskerProfileOptions = {},
  ): Promise<UpsertTaskerProfileResult> {
    if (!userId?.trim()) {
      throw new BadRequestException("A valid userId is required");
    }

    try {
      const existingTasker = await this.prisma.tasker.findUnique({
        where: { userId },
        select: {
          id: true,
          isVerified: true,
        },
      });

      const shouldGenerateAiArtifacts =
        options.generateAiArtifacts !== false &&
        existingTasker?.isVerified === true;

      const reviewComments =
        shouldGenerateAiArtifacts && existingTasker?.id
          ? await this.loadRecentReviewComments(existingTasker.id)
          : [];

      let embedding: number[] | undefined;
      let aiResume: string | undefined;

      if (shouldGenerateAiArtifacts) {
        const enrichedProfileText = this.buildSemanticProfileText({
          name: dto.name,
          bio: dto.bio,
          languages: dto.languages,
          services: dto.services,
          rating: dto.rating,
          totalReviews: dto.totalReviews,
          completionRate: dto.completionRate,
          reviewComments,
        });

        embedding = this.assertValidEmbedding(
          await this.embeddingsService.generateEmbedding(enrichedProfileText),
          "Tasker profile embedding",
          true,
        );
      }

      const { firstName, lastName } = this.splitFullName(dto.name);

      if (shouldGenerateAiArtifacts) {
        const resumePayload = await this.resumeService.generateResume(
          this.buildResumeProfile(dto, firstName, lastName),
        );
        aiResume = JSON.stringify(resumePayload);
      }

      const tasker = await this.runUpsertTaskerProfileTransactionWithRetry({
        userId,
        dto,
        firstName,
        lastName,
        aiResume,
        embedding,
      });

      return {
        taskerId: tasker.id,
        userId: tasker.userId,
        embeddingDimensions: embedding?.length ?? 0,
        aiResume: tasker.aiResume,
      };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      this.logger.error(
        `Failed to upsert tasker profile for user ${userId}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        "Failed to create or update tasker profile",
      );
    }
  }

  async regenerateTaskerAiArtifacts(taskerId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { id: taskerId },
      include: {
        user: true,
        services: {
          include: { category: true },
          where: { isActive: true },
        },
      },
    });

    if (!tasker) {
      throw new NotFoundException("Tasker not found");
    }

    const name = `${tasker.user.firstName ?? ""} ${tasker.user.lastName ?? ""}`
      .replace(/\s+/g, " ")
      .trim();

    const serviceTitles = tasker.services
      .map((service) => service.title)
      .filter((value): value is string => Boolean(value));
    const categoryNames = tasker.services
      .map((service) => service.category?.name)
      .filter((value): value is string => Boolean(value));

    return this.upsertTaskerProfile(
      tasker.userId,
      {
        name: name || tasker.user.email,
        bio: tasker.bio ?? undefined,
        location: tasker.location ?? undefined,
        languages: tasker.languages ?? [],
        services: Array.from(new Set([...serviceTitles, ...categoryNames])),
        rating: tasker.rating,
        totalReviews: tasker.totalReviews,
        completionRate: 0,
      },
      {
        generateAiArtifacts: true,
      },
    );
  }

  async backfillTaskerAiArtifacts(params: {
    taskerId?: string;
    userId?: string;
  }): Promise<BackfillTaskerAiArtifactsResult> {
    params ??= {};
    const resolvedTasker = await this.resolveTaskerForAiBackfill(params);

    const reviewComments = await this.loadRecentReviewComments(
      resolvedTasker.id,
    );

    const serviceTitles = resolvedTasker.services
      .map((service) => service.title)
      .filter((value): value is string => Boolean(value));
    const categoryNames = resolvedTasker.services
      .map((service) => service.category?.name)
      .filter((value): value is string => Boolean(value));

    const completedBookings = await this.prisma.booking.count({
      where: {
        taskerId: resolvedTasker.id,
        status: "COMPLETED",
      },
    });

    const totalBookings = await this.prisma.booking.count({
      where: {
        taskerId: resolvedTasker.id,
      },
    });

    const completionRate =
      totalBookings > 0 ? (completedBookings / totalBookings) * 100 : 0;

    const name =
      `${resolvedTasker.user.firstName ?? ""} ${resolvedTasker.user.lastName ?? ""}`
        .replace(/\s+/g, " ")
        .trim();

    const profileText = this.buildSemanticProfileText({
      name: name || resolvedTasker.user.email,
      bio: resolvedTasker.bio ?? undefined,
      languages: resolvedTasker.languages ?? [],
      services: Array.from(new Set([...serviceTitles, ...categoryNames])),
      rating: resolvedTasker.rating,
      totalReviews: resolvedTasker.totalReviews,
      completionRate,
      reviewComments,
    });

    const embedding = this.assertValidEmbedding(
      await this.embeddingsService.generateEmbedding(profileText),
      "Tasker profile embedding",
      true,
    );

    const resumePayload = await this.resumeService.generateResumeForTasker(
      resolvedTasker.id,
    );

    return this.prisma.$transaction(async (tx) => {
      const tasker = await tx.tasker.update({
        where: { id: resolvedTasker.id },
        data: {
          aiResume: JSON.stringify(resumePayload),
        },
        select: {
          id: true,
          userId: true,
          aiResume: true,
        },
      });

      const vectorLiteral = this.toPgVectorLiteral(embedding);
      await tx.$executeRaw(
        Prisma.sql`UPDATE "Tasker" SET "embedding" = ${vectorLiteral}::vector WHERE "id" = ${tasker.id}`,
      );

      return {
        taskerId: tasker.id,
        userId: tasker.userId,
        embeddingDimensions: embedding.length,
        aiResume: tasker.aiResume,
      };
    });
  }

  async searchTaskersFromTranscription(
    dto: SearchTaskersFromTranscriptionDto,
  ): Promise<SearchTaskersFromTranscriptionResult> {
    const translatedQuery = await this.resolveSearchQuery(
      dto.transcription,
      dto.originalLanguage,
    );

    const results = await this.semanticSearchTaskers({
      query: translatedQuery,
      location: dto.location,
      limit: dto.limit,
      availability: dto.availability,
      verifiedOnly: dto.verifiedOnly,
      minRating: dto.minRating,
      minCompletionRate: dto.minCompletionRate,
      minPricePerHour: dto.minPricePerHour,
      maxPricePerHour: dto.maxPricePerHour,
    });

    return {
      translatedQuery,
      results,
    };
  }

  async semanticSearchTaskers(
    dto: SearchTaskerDto,
  ): Promise<MatchedTaskerDto[]> {
    if (
      dto.maxPricePerHour !== undefined &&
      dto.minPricePerHour !== undefined
    ) {
      if (dto.maxPricePerHour < dto.minPricePerHour) {
        throw new BadRequestException(
          "maxPricePerHour must be greater than or equal to minPricePerHour",
        );
      }
    }

    const query = await this.resolveSearchQuery(
      dto.query,
      dto.originalLanguage,
    );

    if (!this.isLikelyServiceSearchQuery(query)) {
      return [];
    }

    const limit = dto.limit ?? 10;
    const explicitLocation = this.normalizeLocation(dto.location);
    const inferredLocation = this.extractLocationFromQuery(query);
    const locationFilter = explicitLocation ?? inferredLocation;

    const queryEmbedding = this.assertValidEmbedding(
      await this.embeddingsService.generateEmbedding(query),
      "Search query embedding",
    );

    return this.searchTaskersByEmbedding(queryEmbedding, {
      query,
      limit,
      location: locationFilter,
      availability: dto.availability,
      verifiedOnly: dto.verifiedOnly,
      minRating: dto.minRating,
      minCompletionRate: dto.minCompletionRate,
      minPricePerHour: dto.minPricePerHour,
      maxPricePerHour: dto.maxPricePerHour,
    });
  }

  async semanticSearchTaskersWithTranslation(
    dto: SearchTaskerDto,
  ): Promise<SemanticSearchTaskersResult> {
    const originalQuery = dto.query.trim();
    const translatedQuery = await this.resolveSearchQuery(
      dto.query,
      dto.originalLanguage,
    );

    const results = await this.semanticSearchTaskers({
      ...dto,
      query: translatedQuery,
      originalLanguage: undefined,
    });

    return {
      originalQuery,
      translatedQuery,
      results,
    };
  }

  async matchTaskersFromProfile(
    profile: CreateTaskerProfileDto,
    limit = 10,
  ): Promise<MatchedTaskerDto[]> {
    const profileText = [
      profile.name,
      profile.profession,
      profile.skills.join(" "),
      profile.experience,
      profile.location,
      profile.bio,
    ]
      .join(" ")
      .trim();

    const profileEmbedding = this.assertValidEmbedding(
      await this.embeddingsService.generateEmbedding(profileText),
      "Profile embedding",
    );

    return this.searchTaskersByEmbedding(profileEmbedding, {
      query: profileText,
      limit,
      location: profile.location,
    });
  }

  private buildSemanticProfileText(profile: {
    name: string;
    bio?: string;
    languages: string[];
    services: string[];
    rating?: number;
    totalReviews?: number;
    completionRate?: number;
    reviewComments?: string[];
  }): string {
    return [
      profile.name,
      profile.bio ?? "",
      profile.languages.join(" "),
      profile.services.join(" "),
      `rating ${profile.rating ?? 0}`,
      `total reviews ${profile.totalReviews ?? 0}`,
      `completion rate ${profile.completionRate ?? 0}`,
      profile.reviewComments?.length
        ? `recent customer feedback ${profile.reviewComments.join(" ")}`
        : "",
    ]
      .join(" ")
      .trim();
  }

  private async searchTaskersByEmbedding(
    queryEmbedding: number[],
    filters: {
      query?: string;
      limit: number;
      location?: string;
      availability?: boolean;
      verifiedOnly?: boolean;
      minRating?: number;
      minCompletionRate?: number;
      minPricePerHour?: number;
      maxPricePerHour?: number;
    },
  ): Promise<MatchedTaskerDto[]> {
    if (!Array.isArray(queryEmbedding) || queryEmbedding.length === 0) {
      throw new BadRequestException("Query embedding is empty");
    }

    const limit = Math.min(Math.max(filters.limit, 1), 50);
    const vectorLiteral = this.toPgVectorLiteral(queryEmbedding);
    const resolvedCategory = await this.resolveCategoryForQuery(
      filters.query ?? "",
    );

    const conditions: Prisma.Sql[] = [Prisma.sql`t."embedding" IS NOT NULL`];

    const verifiedOnly = filters.verifiedOnly ?? true;
    if (verifiedOnly) {
      conditions.push(Prisma.sql`t."isVerified" = true`);
    }

    if (filters.location) {
      conditions.push(
        Prisma.sql`t."location" ILIKE ${`%${filters.location}%`}`,
      );
    }

    if (filters.availability !== undefined) {
      conditions.push(Prisma.sql`t."availability" = ${filters.availability}`);
    }

    if (filters.minRating !== undefined) {
      conditions.push(Prisma.sql`t."rating" >= ${filters.minRating}`);
    }

    if (filters.minCompletionRate !== undefined) {
      conditions.push(
        Prisma.sql`COALESCE((booking_stats.completed_count::float / NULLIF(booking_stats.total_count, 0)) * 100, 0) >= ${filters.minCompletionRate}`,
      );
    }

    if (filters.minPricePerHour !== undefined) {
      conditions.push(
        Prisma.sql`primary_service."price" IS NOT NULL AND primary_service."price" >= ${filters.minPricePerHour}`,
      );
    }

    if (filters.maxPricePerHour !== undefined) {
      conditions.push(
        Prisma.sql`primary_service."price" IS NOT NULL AND primary_service."price" <= ${filters.maxPricePerHour}`,
      );
    }

    if (resolvedCategory) {
      conditions.push(
        Prisma.sql`EXISTS (
          SELECT 1
          FROM "Service" s
          WHERE s."taskerId" = t."id"
            AND s."categoryId" = ${resolvedCategory.id}
            AND s."isActive" = true
        )`,
      );
    }

    const whereClause = Prisma.join(conditions, " AND ");

    const searchQuerySql = Prisma.sql`
          SELECT
            t."id" AS "taskerId",
            TRIM(CONCAT(u."firstName", ' ', u."lastName")) AS "name",
            COALESCE(t."bio", '') AS "bio",
            COALESCE(t."location", '') AS "location",
            primary_service."categoryId" AS "categoryId",
            COALESCE(primary_service."title", primary_service."categoryName", 'General') AS "primarySkill",
            GREATEST(EXTRACT(YEAR FROM AGE(NOW(), t."createdAt"))::int, 0) AS "experienceYears",
            (1 - (t."embedding" <=> ${vectorLiteral}::vector))::float AS "similarityScore",
            COALESCE(t."rating", 0)::float AS "rating",
            COALESCE(t."totalReviews", 0)::int AS "totalReviews",
            COALESCE((booking_stats.completed_count::float / NULLIF(booking_stats.total_count, 0)) * 100, 0)::float AS "completionRate",
            primary_service."price"::float AS "price",
            primary_service."priceType" AS "priceType"
          FROM "Tasker" t
          INNER JOIN "User" u ON u."id" = t."userId"
          LEFT JOIN LATERAL (
            SELECT
              s."title" AS "title",
              c."name" AS "categoryName",
              c."id" AS "categoryId",
              s."price" AS "price",
              s."priceType" AS "priceType"
            FROM "Service" s
            LEFT JOIN "Category" c ON c."id" = s."categoryId"
            WHERE s."taskerId" = t."id" AND s."isActive" = true
            ORDER BY s."createdAt" DESC
            LIMIT 1
          ) primary_service ON true
          LEFT JOIN (
            SELECT
              b."taskerId",
              COUNT(*)::int AS total_count,
              SUM(CASE WHEN b."status" = 'COMPLETED' THEN 1 ELSE 0 END)::int AS completed_count
            FROM "Booking" b
            GROUP BY b."taskerId"
          ) booking_stats ON booking_stats."taskerId" = t."id"
          WHERE ${whereClause}
          ORDER BY t."embedding" <=> ${vectorLiteral}::vector ASC
          LIMIT ${limit}
        `;

    try {
      const rows =
        await this.executeSemanticSearchWithReconnectRetry(searchQuerySql);

      const normalizedRows = rows.map((row) => ({
        taskerId: row.taskerId,
        name: row.name,
        bio: row.bio ?? "",
        location: row.location ?? "",
        categoryId: row.categoryId ?? resolvedCategory?.id ?? null,
        primarySkill: row.primarySkill,
        experienceYears: Number(row.experienceYears ?? 0),
        similarityScore: Number(row.similarityScore ?? 0),
        rating: Number(row.rating ?? 0),
        totalReviews: Number(row.totalReviews ?? 0),
        completionRate: Number(row.completionRate ?? 0),
        price: row.price === null ? null : Number(row.price),
        priceType: row.priceType ?? null,
      }));

      const averagePriceByType =
        this.calculateAveragePriceByType(normalizedRows);
      const inferredPriceFilters = this.extractPriceFiltersFromQuery(
        filters.query ?? "",
      );

      return normalizedRows.map((tasker) => ({
        ...tasker,
        ...this.generateTaskerExplanation(
          filters.query ?? "",
          tasker,
          averagePriceByType,
          {
            location: filters.location,
            minPricePerHour:
              filters.minPricePerHour ?? inferredPriceFilters.minPricePerHour,
            maxPricePerHour:
              filters.maxPricePerHour ?? inferredPriceFilters.maxPricePerHour,
          },
        ),
      }));
    } catch (error) {
      this.logger.error(
        "Semantic tasker search failed",
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException("Failed to search taskers");
    }
  }

  private async executeSemanticSearchWithReconnectRetry(
    query: Prisma.Sql,
  ): Promise<SemanticTaskerRow[]> {
    for (let attempt = 1; attempt <= this.searchQueryMaxAttempts; attempt++) {
      try {
        return await this.prisma.$queryRaw<SemanticTaskerRow[]>(query);
      } catch (error) {
        const canRetry = this.isRetryablePrismaConnectionError(error);
        const hasNextAttempt = attempt < this.searchQueryMaxAttempts;

        if (!canRetry || !hasNextAttempt) {
          throw error;
        }

        this.logger.warn(
          "Semantic search query lost DB connection, retrying after reconnect",
        );

        await this.prisma.$disconnect();
        await this.prisma.$connect();
      }
    }

    return [];
  }

  private isRetryablePrismaConnectionError(error: unknown): boolean {
    if (!error || typeof error !== "object") {
      return false;
    }

    const maybePrismaError = error as {
      code?: string;
      message?: string;
      name?: string;
    };

    if (
      maybePrismaError.code === "P1017" ||
      maybePrismaError.code === "P1001"
    ) {
      return true;
    }

    if (
      maybePrismaError.name === "PrismaClientKnownRequestError" &&
      maybePrismaError.code === "N/A" &&
      typeof maybePrismaError.message === "string" &&
      maybePrismaError.message.includes("Server has closed the connection")
    ) {
      return true;
    }

    return false;
  }

  private async translateTranscriptionToEnglish(
    transcription: string,
    originalLanguage?: string,
  ): Promise<string> {
    const prompt = [
      "Translate the following user voice transcription into concise English search query text.",
      "Return only the translated English text, with no quotes, markdown, or explanation.",
      originalLanguage
        ? `Original language: ${this.describeLanguageCode(originalLanguage)}`
        : "Source language: unknown local language",
      `Transcription: ${transcription}`,
      "If the input is already English, return it as-is but still normalize it into a clean search phrase.",
    ].join("\n");

    const translated = await this.aiProvider.chat(prompt);
    const normalized = translated.trim().replace(/\s+/g, " ");

    if (!normalized) {
      throw new InternalServerErrorException(
        "Failed to translate transcription into English",
      );
    }

    return normalized;
  }

  private async resolveSearchQuery(
    query: string,
    originalLanguage?: string,
  ): Promise<string> {
    const normalizedQuery = query.trim();

    if (!normalizedQuery) {
      throw new BadRequestException("query is required");
    }

    if (!this.shouldTranslateQuery(originalLanguage)) {
      return normalizedQuery;
    }

    return this.translateTranscriptionToEnglish(
      normalizedQuery,
      originalLanguage,
    );
  }

  private shouldTranslateQuery(originalLanguage?: string): boolean {
    if (!originalLanguage) {
      return false;
    }

    return originalLanguage !== "en";
  }

  private isLikelyServiceSearchQuery(query: string): boolean {
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return false;
    }

    const conversationalPatterns = [
      /^(who are you|what are you|what is your name|hello|hi|hey|how are you|thanks|thank you)[\s.!?]*$/,
    ];

    if (
      conversationalPatterns.some((pattern) => pattern.test(normalizedQuery))
    ) {
      return false;
    }

    const serviceKeywordPattern =
      /\b(electrician|electrical|plumber|plumbing|cleaner|cleaning|carpenter|painting|painter|mechanic|repair|fix|installation|install|wiring|maintenance|service|teacher|tutor|cook|gardener|beauty|hair|nail|spa|driver|delivery|laundry)\b/;
    const serviceIntentPattern =
      /\b(need|looking for|find|hire|book|get me|help with|want|search|request)\b/;
    const serviceConstraintPattern =
      /\b(in|near|around|under|below|less than|more than|at least|max(?:imum)?|min(?:imum)?|price|hourly|daily|weekly|monthly)\b/;

    return (
      serviceKeywordPattern.test(normalizedQuery) ||
      serviceIntentPattern.test(normalizedQuery) ||
      serviceConstraintPattern.test(normalizedQuery)
    );
  }

  private describeLanguageCode(languageCode: string): string {
    switch (languageCode) {
      case "om":
        return "Afan Oromo";
      case "am":
      case "amh":
        return "Amharic";
      case "ti":
        return "Tigrinya";
      case "so":
        return "Somali";
      case "sid":
        return "Sidamo";
      case "en":
        return "English";
      default:
        return languageCode;
    }
  }

  private calculateAveragePriceByType(
    taskers: Array<{ price: number | null; priceType: PriceType | null }>,
  ): Partial<Record<PriceType, number>> {
    const buckets: Partial<
      Record<PriceType, { total: number; count: number }>
    > = {};

    for (const tasker of taskers) {
      if (
        tasker.price === null ||
        !Number.isFinite(tasker.price) ||
        tasker.priceType === null
      ) {
        continue;
      }

      const existing = buckets[tasker.priceType] ?? { total: 0, count: 0 };
      existing.total += tasker.price;
      existing.count += 1;
      buckets[tasker.priceType] = existing;
    }

    const averages: Partial<Record<PriceType, number>> = {};

    for (const [priceType, aggregate] of Object.entries(buckets) as Array<
      [PriceType, { total: number; count: number }]
    >) {
      if (aggregate.count > 0) {
        averages[priceType] = aggregate.total / aggregate.count;
      }
    }

    return averages;
  }

  private generateTaskerExplanation(
    query: string,
    tasker: {
      location: string;
      primarySkill: string;
      similarityScore: number;
      rating: number;
      totalReviews: number;
      completionRate: number;
      price: number | null;
      priceType: PriceType | null;
      experienceYears: number;
    },
    averagePriceByType: Partial<Record<PriceType, number>>,
    filters: {
      location?: string;
      minPricePerHour?: number;
      maxPricePerHour?: number;
    },
  ): TaskerExplanation {
    const normalizedQuery = query.toLowerCase();
    const normalizedSkill = tasker.primarySkill.toLowerCase();
    const normalizedTaskerLocation = tasker.location.trim().toLowerCase();
    const normalizedRequestedLocation = (filters.location ?? "")
      .trim()
      .toLowerCase();
    const completionRateRatio = this.toCompletionRateRatio(
      tasker.completionRate,
    );

    const matchConfidence: MatchConfidence =
      tasker.similarityScore >= 0.75
        ? "High"
        : tasker.similarityScore >= 0.45
          ? "Medium"
          : "Low";

    const reasons: string[] = [];

    if (
      normalizedRequestedLocation &&
      normalizedTaskerLocation.includes(normalizedRequestedLocation)
    ) {
      reasons.push(`Located in ${filters.location}`);
    }

    if (
      normalizedQuery &&
      normalizedSkill &&
      normalizedQuery.includes(normalizedSkill)
    ) {
      reasons.push(`Matches your request for ${tasker.primarySkill}`);
    }

    if (tasker.similarityScore >= 0.75) {
      reasons.push("Strong semantic match for your request");
    } else if (tasker.similarityScore >= 0.45) {
      reasons.push("Relevant match for your request");
    }

    if (tasker.rating >= 4.5) {
      reasons.push("Highly rated professional");
    }

    if (tasker.totalReviews >= 20) {
      reasons.push("Trusted by many customers");
    }

    if (completionRateRatio >= 0.9) {
      reasons.push("Strong completion history");
    } else if (completionRateRatio >= 0.7) {
      reasons.push("Reliable job completion history");
    }

    const averageForType =
      tasker.priceType !== null ? averagePriceByType[tasker.priceType] : null;
    if (
      tasker.price !== null &&
      typeof averageForType === "number" &&
      averageForType > 0 &&
      tasker.price < averageForType
    ) {
      reasons.push("Affordable service pricing");
    }

    if (
      tasker.price !== null &&
      filters.maxPricePerHour !== undefined &&
      tasker.price <= filters.maxPricePerHour
    ) {
      reasons.push(`Within your budget (<= ${filters.maxPricePerHour})`);
    } else if (
      tasker.price !== null &&
      filters.minPricePerHour !== undefined &&
      tasker.price >= filters.minPricePerHour
    ) {
      reasons.push(`Matches your minimum budget (${filters.minPricePerHour}+)`);
    }

    if (tasker.experienceYears >= 5) {
      reasons.push("Experienced worker");
    }

    const recommendationReasons = reasons.slice(0, 5);

    const warnings: string[] = [];

    if (tasker.rating === 0) {
      warnings.push("No customer reviews yet");
    }

    if (tasker.totalReviews === 0) {
      warnings.push("New profile with limited feedback");
    }

    if (tasker.completionRate === 0) {
      warnings.push("No completed jobs recorded yet");
    }

    if (tasker.similarityScore < 0.35) {
      warnings.push("Weak match compared with other results");
    }

    return {
      matchConfidence,
      recommendationReasons,
      trustWarnings: warnings.slice(0, 3),
    };
  }

  private toCompletionRateRatio(completionRate: number): number {
    if (!Number.isFinite(completionRate)) {
      return 0;
    }

    // Accept both ratio format (0-1) and percentage format (0-100).
    if (completionRate > 1) {
      return completionRate / 100;
    }

    return completionRate;
  }

  private extractPriceFiltersFromQuery(query: string): PriceFilters {
    if (!query?.trim()) {
      return {};
    }

    const normalizedQuery = query.toLowerCase();
    const maxPriceMatch = normalizedQuery.match(
      /(?:under|below|less than|at most|max(?:imum)?|<=)\s*(\d+(?:\.\d+)?)/,
    );
    const minPriceMatch = normalizedQuery.match(
      /(?:over|above|more than|at least|min(?:imum)?|>=)\s*(\d+(?:\.\d+)?)/,
    );

    const maxPricePerHour = maxPriceMatch
      ? Number(maxPriceMatch[1])
      : undefined;
    const minPricePerHour = minPriceMatch
      ? Number(minPriceMatch[1])
      : undefined;

    return {
      minPricePerHour:
        minPricePerHour !== undefined && Number.isFinite(minPricePerHour)
          ? minPricePerHour
          : undefined,
      maxPricePerHour:
        maxPricePerHour !== undefined && Number.isFinite(maxPricePerHour)
          ? maxPricePerHour
          : undefined,
    };
  }

  private async resolveCategoryForQuery(
    query: string,
  ): Promise<ResolvedCategory | null> {
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return null;
    }

    const categories = await this.prisma.category.findMany({
      select: {
        id: true,
        name: true,
        description: true,
      },
    });

    let bestCategory: ResolvedCategory | null = null;
    let bestScore = 0;

    for (const category of categories as ResolvedCategory[]) {
      const score = this.scoreCategoryMatch(normalizedQuery, category);

      if (score > bestScore) {
        bestScore = score;
        bestCategory = category;
      }
    }

    return bestScore >= 0.35 ? bestCategory : null;
  }

  private scoreCategoryMatch(
    query: string,
    category: ResolvedCategory,
  ): number {
    const categoryName = category.name.trim().toLowerCase();
    const categoryDescription = (category.description ?? "")
      .trim()
      .toLowerCase();

    if (!categoryName) {
      return 0;
    }

    if (query === categoryName) {
      return 1;
    }

    if (query.includes(categoryName)) {
      return 0.95;
    }

    const queryTokens = new Set(query.split(/[^a-z0-9]+/).filter(Boolean));
    const nameTokens = categoryName.split(/[^a-z0-9]+/).filter(Boolean);
    const descriptionTokens = categoryDescription
      .split(/[^a-z0-9]+/)
      .filter(Boolean);

    const sharedNameTokens = nameTokens.filter((token) =>
      queryTokens.has(token),
    );
    const sharedDescriptionTokens = descriptionTokens.filter((token) =>
      queryTokens.has(token),
    );

    const nameScore =
      nameTokens.length > 0 ? sharedNameTokens.length / nameTokens.length : 0;
    const descriptionScore =
      descriptionTokens.length > 0
        ? sharedDescriptionTokens.length / descriptionTokens.length
        : 0;

    return Math.max(nameScore, descriptionScore);
  }

  private toPgVectorLiteral(values: number[]): string {
    return `[${values.join(",")}]`;
  }

  private async runUpsertTaskerProfileTransactionWithRetry(params: {
    userId: string;
    dto: UpsertTaskerProfileDto;
    firstName: string;
    lastName: string;
    aiResume?: string;
    embedding?: number[];
  }) {
    let lastError: unknown;

    for (let attempt = 1; attempt <= this.upsertTxMaxAttempts; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const user = await tx.user.findUnique({
              where: { id: params.userId },
              select: { id: true },
            });

            if (!user) {
              throw new NotFoundException("User not found");
            }

            await tx.user.update({
              where: { id: params.userId },
              data: {
                firstName: params.firstName,
                lastName: params.lastName,
              },
            });

            const taskerRecord = await tx.tasker.upsert({
              where: { userId: params.userId },
              create: {
                userId: params.userId,
                bio: params.dto.bio,
                location: params.dto.location,
                languages: params.dto.languages,
                availability: params.dto.availability ?? true,
                rating: params.dto.rating ?? 0,
                totalReviews: params.dto.totalReviews ?? 0,
                aiResume: params.aiResume ?? null,
              },
              update: {
                bio: params.dto.bio,
                location: params.dto.location,
                languages: params.dto.languages,
                availability: params.dto.availability,
                rating: params.dto.rating,
                totalReviews: params.dto.totalReviews,
                aiResume: params.aiResume,
              },
              select: {
                id: true,
                userId: true,
                aiResume: true,
              },
            });

            if (params.embedding && params.embedding.length > 0) {
              const vectorLiteral = this.toPgVectorLiteral(params.embedding);
              await tx.$executeRaw(
                Prisma.sql`UPDATE "Tasker" SET "embedding" = ${vectorLiteral}::vector WHERE "id" = ${taskerRecord.id}`,
              );
            }

            return taskerRecord;
          },
          {
            maxWait: 10000,
            timeout: 15000,
          },
        );
      } catch (error) {
        lastError = error;

        if (
          !this.isTransactionStartTimeout(error) ||
          attempt >= this.upsertTxMaxAttempts
        ) {
          throw error;
        }

        this.logger.warn(
          `Retrying upsertTaskerProfile transaction after start-timeout (attempt ${attempt + 1}/${this.upsertTxMaxAttempts})`,
        );
        await this.sleep(300);
      }
    }

    throw lastError;
  }

  private isTransactionStartTimeout(error: unknown): boolean {
    if (!(error instanceof Error)) {
      return false;
    }

    return error.message.includes(
      "Unable to start a transaction in the given time",
    );
  }

  private async sleep(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  private assertValidEmbedding(
    embedding: number[],
    name: string,
    isServerSide = false,
  ): number[] {
    if (!Array.isArray(embedding) || embedding.length === 0) {
      if (isServerSide) {
        throw new InternalServerErrorException(`${name} is empty`);
      }

      throw new BadRequestException(
        "Could not derive an embedding from the provided text",
      );
    }

    const hasNonFinite = embedding.some((value) => !Number.isFinite(value));
    if (hasNonFinite) {
      if (isServerSide) {
        throw new InternalServerErrorException(
          `${name} contains invalid values`,
        );
      }

      throw new BadRequestException("Search query contains unsupported values");
    }

    return embedding;
  }

  private splitFullName(name: string): { firstName: string; lastName: string } {
    const normalized = name.trim().replace(/\s+/g, " ");
    if (!normalized) {
      return { firstName: "Tasker", lastName: "" };
    }

    const [firstName, ...rest] = normalized.split(" ");
    return {
      firstName,
      lastName: rest.join(" "),
    };
  }

  private buildResumeProfile(
    dto: UpsertTaskerProfileDto,
    firstName: string,
    lastName: string,
  ) {
    const displayName = `${firstName} ${lastName}`.trim();
    const uniqueSkills = Array.from(
      new Set([...(dto.languages ?? []), ...(dto.services ?? [])]),
    );

    return {
      name: displayName,
      skills: uniqueSkills,
      experience: [],
      certifications: [],
      bio: dto.bio,
      location: dto.location,
      languages: dto.languages,
      services: dto.services,
      rating: dto.rating,
      totalReviews: dto.totalReviews,
      projects: dto.services
        .slice(0, 5)
        .map((service) => `${service} projects`),
      education: "N/A",
    };
  }

  private async resolveTaskerForAiBackfill(params: {
    taskerId?: string;
    userId?: string;
  }) {
    params ??= {};

    if (!params.taskerId?.trim() && !params.userId?.trim()) {
      throw new BadRequestException("taskerId or userId is required");
    }

    const tasker = await this.prisma.tasker.findFirst({
      where: params.taskerId?.trim()
        ? { id: params.taskerId.trim() }
        : { userId: params.userId?.trim() },
      include: {
        user: true,
        services: {
          include: { category: true },
          where: { isActive: true },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!tasker) {
      throw new NotFoundException("Tasker not found");
    }

    if (params.userId?.trim() && tasker.userId !== params.userId.trim()) {
      throw new BadRequestException(
        "The provided userId does not belong to the provided taskerId",
      );
    }

    return tasker;
  }

  private async loadRecentReviewComments(taskerId: string): Promise<string[]> {
    const reviews = await this.prisma.review.findMany({
      where: {
        taskerId,
        comment: {
          not: null,
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 5,
      select: {
        comment: true,
      },
    });

    return reviews
      .map((review) => review.comment?.trim())
      .filter((comment): comment is string => Boolean(comment));
  }

  private normalizeLocation(location?: string): string | undefined {
    const normalized = location?.trim().replace(/\s+/g, " ");
    return normalized ? normalized : undefined;
  }

  private extractLocationFromQuery(query: string): string | undefined {
    const normalizedQuery = query.trim().replace(/\s+/g, " ");
    if (!normalizedQuery) {
      return undefined;
    }

    const patterns = [
      /\b(?:in|at|around|near|from)\s+([a-z][a-z\s'-]{1,40}?)(?:\s+(?:town|city))?(?=$|[,.!?;]|\s+(?:for|with|who|that|and|or|to)\b)/i,
      /\b([a-z][a-z\s'-]{1,40})\s+(?:town|city)\b/i,
    ];

    for (const pattern of patterns) {
      const match = normalizedQuery.match(pattern);
      const candidate = match?.[1];
      const cleaned = candidate
        ?.replace(/\b(?:town|city|area)\b/gi, "")
        .trim()
        .replace(/\s+/g, " ");

      if (!cleaned) {
        continue;
      }

      if (/\d/.test(cleaned)) {
        continue;
      }

      const wordCount = cleaned.split(" ").filter(Boolean).length;
      if (wordCount > 4) {
        continue;
      }

      return cleaned;
    }

    return undefined;
  }
}
