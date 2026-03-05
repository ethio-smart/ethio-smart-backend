import { Controller, Post, Body } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { AiService } from "./ai.service";
import { ResumeService } from "./resume/resume.service";
import { CreateTaskerProfileDto } from "./dto/createTasker.dto";
import { SearchTaskerDto } from "./dto/searchTasker.dto";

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
  async generateResume(@Body() profile: any) {
    const resume = await this.resumeService.generateResume(profile);
    return { resume };
  }
}
