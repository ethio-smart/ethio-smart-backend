import { Test, TestingModule } from "@nestjs/testing";
import { AiController } from "./ai.controller";
import { AiService } from "./ai.service";
import { ResumeService } from "./resume/resume.service";

describe("AiController", () => {
  let controller: AiController;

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
          },
        },
      ],
    }).compile();

    controller = module.get<AiController>(AiController);
  });

  it("should be defined", () => {
    expect(controller).toBeDefined();
  });
});
