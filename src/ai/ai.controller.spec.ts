import { Test, TestingModule } from "@nestjs/testing";
import { AiController } from "./ai.controller";
import { AiService } from "./ai.service";
import { ResumeService } from "./resume/resume.service";

describe("AiController", () => {
  let controller: AiController;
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
    resumeService = module.get(ResumeService);
  });

  it("should be defined", () => {
    expect(controller).toBeDefined();
  });

  it("returns authenticated user's resume", async () => {
    resumeService.generateResumeForUser.mockResolvedValue("resume-content");

    const result = await controller.generateMyResume({
      user: { userId: "user-1" },
    });

    expect(resumeService.generateResumeForUser).toHaveBeenCalledWith("user-1");
    expect(result).toEqual({ resume: "resume-content" });
  });

  it("returns selected tasker's resume", async () => {
    resumeService.generateResumeForTasker.mockResolvedValue("tasker-resume");

    const result = await controller.getTaskerResume("tasker-123");

    expect(resumeService.generateResumeForTasker).toHaveBeenCalledWith(
      "tasker-123",
    );
    expect(result).toEqual({ resume: "tasker-resume" });
  });
});
