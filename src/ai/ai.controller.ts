import { Controller, Post, Body } from "@nestjs/common";
import { ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { AiService } from "./ai.service";
import { ResumeService } from "./resume/resume.service";
import { CreateTaskerProfileDto } from "./dto/createTasker.dto";
import { SearchTaskerDto } from "./dto/searchTasker.dto";
import { ResumeProfileDto } from "./dto/resumeProfile.dto";

@ApiTags("AI")
@Controller("ai")
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly resumeService: ResumeService,
  ) {}

  @Post("search-taskers")
  async semanticSearchTaskers(@Body() dto: SearchTaskerDto) {
    return this.aiService.semanticSearchTaskers(dto);
  }

  @Post("match-taskers")
  async matchTaskersFromProfile(@Body() dto: CreateTaskerProfileDto) {
    return this.aiService.matchTaskersFromProfile(dto);
  }

  @Post("resume")
  @ApiOkResponse({
    schema: {
      example: {
        resume:
          "Abel Tesfaye\n\nSummary\n5 years of experience with strengths in house wiring, electrical installation.\n\nSkills\nhouse wiring, electrical installation\n\nProjects\n- Residential apartment wiring project\n\nEducation\nDiploma in Electrical Engineering",
      },
    },
  })
  async generateResume(@Body() profile: ResumeProfileDto) {
    const resume = await this.resumeService.generateResume(profile);
    return { resume };
  }
}
