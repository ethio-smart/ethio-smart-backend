import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { AiService } from "./ai.service";
import { ResumeService } from "./resume/resume.service";
import { CreateTaskerProfileDto } from "./dto/create-tasker-profile.dto";
import { SearchTaskerDto } from "./dto/search-tasker.dto";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";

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
  async generateResume(@Body() profile: CreateTaskerProfileDto) {
    const resume = await this.resumeService.generateResume(profile);
    return { resume };
  }

  @Get("resume/me")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOkResponse({
    schema: {
      example: {
        resume:
          "Abel Tesfaye\n\nSummary\n5 years of experience with strengths in house wiring, electrical installation.\n\nSkills\nhouse wiring, electrical installation\n\nProjects\n- Residential apartment wiring project\n\nEducation\nN/A",
      },
    },
  })
  async generateMyResume(
    @Req() req: { user?: { userId?: string; id?: string } },
  ) {
    const userId = req.user?.userId ?? req.user?.id;

    if (!userId) {
      throw new UnauthorizedException("User context not available");
    }

    const resume = await this.resumeService.generateResumeForUser(userId);
    return { resume };
  }

  @Get("resume/tasker/:taskerId")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOkResponse({
    schema: {
      example: {
        resume:
          "Abel Tesfaye\n\nSummary\n5 years of experience with strengths in house wiring, electrical installation.\n\nSkills\nhouse wiring, electrical installation\n\nProjects\n- Residential apartment wiring project\n\nEducation\nN/A",
      },
    },
  })
  async getTaskerResume(@Param("taskerId") taskerId: string) {
    const resume = await this.resumeService.generateResumeForTasker(taskerId);
    return { resume };
  }
}
