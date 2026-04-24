import { Test, TestingModule } from "@nestjs/testing";
import { AiService } from "./ai.service";
import { PrismaService } from "../../prisma/prisma.service";
import { EmbeddingsService } from "./embeddings/embeddings.service";
import { ResumeService } from "./resume/resume.service";
import { IAiProvider } from "./interfaces/ai.interface";
import { OriginalLanguageCode } from "./dto/search-taskers-from-transcription.dto";

describe("AiService", () => {
  let service: AiService;
  let prismaService: {
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
    $disconnect: jest.Mock;
    $connect: jest.Mock;
    category: {
      findMany: jest.Mock;
    };
    tasker: {
      findMany: jest.Mock;
    };
    user: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let embeddingsService: {
    generateEmbedding: jest.Mock;
  };
  let aiProvider: IAiProvider & { chat: jest.Mock };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        {
          provide: PrismaService,
          useValue: {
            $transaction: jest.fn(),
            $queryRaw: jest.fn(),
            $disconnect: jest.fn(),
            $connect: jest.fn(),
            category: {
              findMany: jest.fn().mockResolvedValue([]),
            },
            tasker: {
              findMany: jest.fn(),
            },
            user: {
              findUnique: jest.fn(),
              update: jest.fn(),
            },
          },
        },
        {
          provide: EmbeddingsService,
          useValue: {
            generateEmbedding: jest.fn(),
          },
        },
        {
          provide: ResumeService,
          useValue: {
            generateResume: jest.fn(),
            generateResumeForTasker: jest.fn(),
          },
        },
        {
          provide: "AI_SERVICE",
          useValue: {
            chat: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<AiService>(AiService);
    prismaService = module.get(PrismaService);
    embeddingsService = module.get(EmbeddingsService);
    aiProvider = module.get("AI_SERVICE");
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  it("infers location from query text when location is omitted", async () => {
    embeddingsService.generateEmbedding.mockResolvedValue([0.12, 0.34]);
    prismaService.$queryRaw.mockResolvedValue([]);

    await service.semanticSearchTaskers({
      query: "Fix house electrical wiring in Jimma town",
      limit: 5,
    });

    const queryArg = prismaService.$queryRaw.mock.calls[0]?.[0] as {
      values?: unknown[];
    };

    expect(queryArg.values).toContain("%Jimma%");
  });

  it("translates Oromo queries before searching", async () => {
    aiProvider.chat.mockResolvedValue("electrician in Jimma");
    embeddingsService.generateEmbedding.mockResolvedValue([0.11, 0.22]);
    prismaService.$queryRaw.mockResolvedValue([]);

    await service.semanticSearchTaskers({
      query: "mana harka elektirikii Jimmaa keessa",
      originalLanguage: OriginalLanguageCode.OM,
      limit: 5,
    });

    expect(aiProvider.chat).toHaveBeenCalled();
    expect(embeddingsService.generateEmbedding).toHaveBeenCalledWith(
      "electrician in Jimma",
    );
  });

  it("translates Amharic queries when using amh code", async () => {
    aiProvider.chat.mockResolvedValue("electrician in Addis Ababa");
    embeddingsService.generateEmbedding.mockResolvedValue([0.31, 0.41]);
    prismaService.$queryRaw.mockResolvedValue([]);

    await service.semanticSearchTaskers({
      query: "የኤሌክትሪክ ባለሙያ አዲስ አበባ",
      originalLanguage: OriginalLanguageCode.AMH,
      limit: 5,
    });

    expect(aiProvider.chat).toHaveBeenCalled();
    expect(embeddingsService.generateEmbedding).toHaveBeenCalledWith(
      "electrician in Addis Ababa",
    );
  });

  it("uses English queries directly without translation", async () => {
    embeddingsService.generateEmbedding.mockResolvedValue([0.51, 0.61]);
    prismaService.$queryRaw.mockResolvedValue([]);

    await service.semanticSearchTaskers({
      query: "Need an electrician in Jimma",
      originalLanguage: OriginalLanguageCode.EN,
      limit: 5,
    });

    expect(aiProvider.chat).not.toHaveBeenCalled();
    expect(embeddingsService.generateEmbedding).toHaveBeenCalledWith(
      "Need an electrician in Jimma",
    );
  });

  it("returns empty results for non-service conversational queries", async () => {
    const result = await service.semanticSearchTaskers({
      query: "Who are you",
      limit: 5,
    });

    expect(result).toEqual([]);
    expect(embeddingsService.generateEmbedding).not.toHaveBeenCalled();
    expect(prismaService.$queryRaw).not.toHaveBeenCalled();
  });

  it("uses explicit location over inferred query location", async () => {
    embeddingsService.generateEmbedding.mockResolvedValue([0.56, 0.78]);
    prismaService.$queryRaw.mockResolvedValue([]);

    await service.semanticSearchTaskers({
      query: "Need electrical work in Adama",
      location: "Jimma",
      limit: 5,
    });

    const queryArg = prismaService.$queryRaw.mock.calls[0]?.[0] as {
      values?: unknown[];
    };

    expect(queryArg.values).toContain("%Jimma%");
    expect(queryArg.values).not.toContain("%Adama%");
  });

  it("translates manual transcription before searching", async () => {
    aiProvider.chat.mockResolvedValue("electrician in Jimma");
    embeddingsService.generateEmbedding.mockResolvedValue([0.1, 0.2]);
    prismaService.$queryRaw.mockResolvedValue([]);

    const result = await service.searchTaskersFromTranscription({
      transcription: "mana harka elektirikii Jimmaa keessa",
      originalLanguage: OriginalLanguageCode.OM,
    });

    expect(aiProvider.chat).toHaveBeenCalled();
    expect(result.translatedQuery).toBe("electrician in Jimma");
  });

  it("adds explanation, confidence, and warnings to semantic search results", async () => {
    embeddingsService.generateEmbedding.mockResolvedValue([0.3, 0.4]);
    prismaService.$queryRaw.mockResolvedValue([
      {
        taskerId: "tasker-1",
        name: "Abel Tesfaye",
        categoryId: null,
        primarySkill: "Cleaning",
        experienceYears: 6,
        similarityScore: 0.81,
        rating: 4.8,
        totalReviews: 40,
        completionRate: 92,
        price: 20,
        priceType: "HOURLY",
      },
      {
        taskerId: "tasker-2",
        name: "New Worker",
        categoryId: null,
        primarySkill: "Cleaning",
        experienceYears: 1,
        similarityScore: 0.25,
        rating: 0,
        totalReviews: 0,
        completionRate: 0,
        price: 40,
        priceType: "HOURLY",
      },
    ]);

    const result = await service.semanticSearchTaskers({
      query: "Looking for cleaning service",
      limit: 2,
    });

    expect(result[0].matchConfidence).toBe("High");
    expect(result[0].recommendationReasons).toEqual(
      expect.arrayContaining([
        "Matches your request for Cleaning",
        "Strong semantic match for your request",
        "Highly rated professional",
        "Trusted by many customers",
      ]),
    );
    expect(result[0].trustWarnings).toEqual([]);

    expect(result[1].matchConfidence).toBe("Low");
    expect(result[1].trustWarnings).toEqual(
      expect.arrayContaining([
        "No customer reviews yet",
        "New profile with limited feedback",
        "No completed jobs recorded yet",
      ]),
    );
  });

  it("attaches a matched category id when the query resolves to a category", async () => {
    embeddingsService.generateEmbedding.mockResolvedValue([0.6, 0.7]);
    prismaService.category.findMany.mockResolvedValue([
      {
        id: "453a47db-d346-467d-a781-be1cff3eec65",
        name: "Tutoring",
        description:
          "Educational services that help students improve their knowledge and academic performance through private lessons and skill training.",
      },
    ]);
    prismaService.$queryRaw.mockResolvedValue([
      {
        taskerId: "tasker-1",
        name: "Tutor Pro",
        categoryId: null,
        bio: "Experienced private tutor",
        location: "Addis Ababa",
        primarySkill: "Tutoring",
        experienceYears: 4,
        similarityScore: 0.88,
        rating: 4.9,
        totalReviews: 12,
        completionRate: 90,
        price: 25,
        priceType: "HOURLY",
      },
    ]);

    const result = await service.semanticSearchTaskers({
      query: "Need tutoring for mathematics",
      limit: 5,
    });

    expect(result[0].categoryId).toBe("453a47db-d346-467d-a781-be1cff3eec65");
  });

  it("includes location and budget reasons when user constraints are satisfied", async () => {
    embeddingsService.generateEmbedding.mockResolvedValue([0.2, 0.3]);
    prismaService.category.findMany.mockResolvedValue([]);
    prismaService.$queryRaw.mockResolvedValue([
      {
        taskerId: "tasker-3",
        name: "Donald Trump",
        bio: "Professional electrician with 5+ years of experience",
        location: "Arada, Addis Ababa",
        primarySkill:
          "Deep electrical maintenance and installation inside home.",
        experienceYears: 0,
        similarityScore: 0.245,
        rating: 0,
        totalReviews: 0,
        completionRate: 0,
        price: 5,
        priceType: "DAILY",
      },
    ]);

    const result = await service.semanticSearchTaskers({
      query: "Fix house electrical wiring with less than 10 price per hour",
      location: "Addis Ababa",
      limit: 10,
    });

    expect(result[0].recommendationReasons).toEqual(
      expect.arrayContaining([
        "Located in Addis Ababa",
        "Within your budget (<= 10)",
      ]),
    );
  });

  it("retries semantic search after reconnect when server closes connection", async () => {
    embeddingsService.generateEmbedding.mockResolvedValue([0.2, 0.5]);
    prismaService.category.findMany.mockResolvedValue([]);
    prismaService.$queryRaw
      .mockRejectedValueOnce({
        name: "PrismaClientKnownRequestError",
        code: "N/A",
        message: "Raw query failed. Message: Server has closed the connection.",
      })
      .mockResolvedValueOnce([]);

    const result = await service.semanticSearchTaskers({
      query: "Need a plumber in Jimma",
      limit: 5,
    });

    expect(result).toEqual([]);
    expect(prismaService.$disconnect).toHaveBeenCalledTimes(1);
    expect(prismaService.$connect).toHaveBeenCalledTimes(1);
    expect(prismaService.$queryRaw).toHaveBeenCalledTimes(2);
  });
});
