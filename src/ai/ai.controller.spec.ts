import { Test, TestingModule } from "@nestjs/testing";
import { AiController } from "./ai.controller";
import { AiService } from "./ai.service";
import { ResumeService } from "./resume/resume.service";

describe("AiController", () => {
  let controller: AiController;
  let aiService: {
    semanticSearchTaskers: jest.Mock;
    matchTaskersFromProfile: jest.Mock;
    backfillTaskerAiArtifacts: jest.Mock;
  };
  let resumeService: {
    generateResume: jest.Mock;
    generateResumeForUser: jest.Mock;
    generateResumeForTasker: jest.Mock;
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AiController],
      providers: [
        {
          provide: AiService,
          useValue: {
            semanticSearchTaskers: jest.fn(),
            matchTaskersFromProfile: jest.fn(),
            backfillTaskerAiArtifacts: jest.fn(),
          },
        },
        {
          provide: ResumeService,
          useValue: {
            generateResume: jest.fn(),
            generateResumeForUser: jest.fn(),
            generateResumeForTasker: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<AiController>(AiController);
    aiService = module.get(AiService);
    resumeService = module.get(ResumeService);
  });

  it("should be defined", () => {
    expect(controller).toBeDefined();
  });

  it("returns authenticated user's resume", async () => {
    resumeService.generateResumeForUser.mockResolvedValue({
      Name: "User One",
      Location: "Addis Ababa",
      Summary: "Profile summary",
      Experience: "1 year",
      Services: ["Cleaning"],
      "Works Delivered": ["Home cleaning"],
      Languages: ["English"],
      Rating: "4.5/5 from 10 reviews",
      Availability: "Available",
      Skills: ["Cleaning", "English"],
      Education: "N/A",
    });

    const result = await controller.generateMyResume({
      user: { userId: "user-1" },
    });

    expect(resumeService.generateResumeForUser).toHaveBeenCalledWith("user-1");
    expect(result).toEqual({
      resume: {
        Name: "User One",
        Location: "Addis Ababa",
        Summary: "Profile summary",
        Experience: "1 year",
        Services: ["Cleaning"],
        "Works Delivered": ["Home cleaning"],
        Languages: ["English"],
        Rating: "4.5/5 from 10 reviews",
        Availability: "Available",
        Skills: ["Cleaning", "English"],
        Education: "N/A",
      },
    });
  });

  it("returns selected tasker's resume", async () => {
    resumeService.generateResumeForTasker.mockResolvedValue({
      Name: "Tasker One",
      Location: "Jimma",
      Summary: "Tasker summary",
      Experience: "3 years",
      Services: ["Electrical installation"],
      "Works Delivered": ["Office wiring"],
      Languages: ["Amharic", "English"],
      Rating: "4.9/5 from 42 reviews",
      Availability: "Available",
      Skills: ["Electrical installation", "Amharic", "English"],
      Education: "N/A",
    });

    const result = await controller.getTaskerResume("tasker-123");

    expect(resumeService.generateResumeForTasker).toHaveBeenCalledWith(
      "tasker-123",
    );
    expect(result).toEqual({
      resume: {
        Name: "Tasker One",
        Location: "Jimma",
        Summary: "Tasker summary",
        Experience: "3 years",
        Services: ["Electrical installation"],
        "Works Delivered": ["Office wiring"],
        Languages: ["Amharic", "English"],
        Rating: "4.9/5 from 42 reviews",
        Availability: "Available",
        Skills: ["Electrical installation", "Amharic", "English"],
        Education: "N/A",
      },
    });
  });

  it("backfills tasker AI artifacts", async () => {
    aiService.backfillTaskerAiArtifacts.mockResolvedValue({
      taskerId: "tasker-123",
      userId: "user-123",
      embeddingDimensions: 384,
      aiResume: '{"Name":"Tasker One"}',
    });

    const result = await controller.backfillTaskerAiArtifacts({
      taskerId: "tasker-123",
    });

    expect(aiService.backfillTaskerAiArtifacts).toHaveBeenCalledWith({
      taskerId: "tasker-123",
    });
    expect(result).toEqual({
      taskerId: "tasker-123",
      userId: "user-123",
      embeddingDimensions: 384,
      aiResume: '{"Name":"Tasker One"}',
    });
  });
});
