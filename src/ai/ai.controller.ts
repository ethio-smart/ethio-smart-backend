import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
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
import { UpsertTaskerProfileDto } from "./dto/upsert-tasker-profile.dto";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";

@ApiTags("AI")
@Controller("ai")
export class AiController {
  private readonly allowTaskerTestMetricsEdit =
    process.env.ALLOW_TASKER_TEST_METRICS_EDIT === "true";

  constructor(
    private readonly aiService: AiService,
    private readonly resumeService: ResumeService,
  ) {}

  @Post("search-taskers")
  @HttpCode(200)
  async semanticSearchTaskers(@Body() dto: SearchTaskerDto) {
    return this.aiService.semanticSearchTaskers(dto);
  }

  @Post("match-taskers")
  async matchTaskersFromProfile(@Body() dto: CreateTaskerProfileDto) {
    return this.aiService.matchTaskersFromProfile(dto);
  }

  @Post("taskers/:userId/profile")
  async upsertTaskerProfile(
    @Param("userId") userId: string,
    @Body() dto: UpsertTaskerProfileDto,
  ) {
    return this.aiService.upsertTaskerProfile(userId, dto);
  }

  @Post("taskers/me/profile")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async upsertMyTaskerProfile(
    @Req() req: { user?: { userId?: string; id?: string } },
    @Body() dto: UpsertTaskerProfileDto,
  ) {
    this.assertTaskerMetricUpdateAllowed(dto);

    const userId = req.user?.userId ?? req.user?.id;

    if (!userId) {
      throw new UnauthorizedException("User context not available");
    }

    return this.aiService.upsertTaskerProfile(userId, dto);
  }

  private assertTaskerMetricUpdateAllowed(dto: UpsertTaskerProfileDto) {
    const attemptedMetricUpdate =
      dto.rating !== undefined ||
      dto.totalReviews !== undefined ||
      dto.completionRate !== undefined;

    if (attemptedMetricUpdate && !this.allowTaskerTestMetricsEdit) {
      throw new BadRequestException(
        "rating, totalReviews, and completionRate are read-only for taskers. Set ALLOW_TASKER_TEST_METRICS_EDIT=true to allow testing updates.",
      );
    }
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
