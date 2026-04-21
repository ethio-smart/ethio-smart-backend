import { Test, TestingModule } from "@nestjs/testing";
import { AiService } from "./ai.service";
import { PrismaService } from "../../prisma/prisma.service";
import { EmbeddingsService } from "./embeddings/embeddings.service";
import { ResumeService } from "./resume/resume.service";

describe("AiService", () => {
  let service: AiService;
  let prismaService: {
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        {
          provide: PrismaService,
          useValue: {
            $transaction: jest.fn(),
            $queryRaw: jest.fn(),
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
          },
        },
      ],
    }).compile();

    service = module.get<AiService>(AiService);
    prismaService = module.get(PrismaService);
    embeddingsService = module.get(EmbeddingsService);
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
});
