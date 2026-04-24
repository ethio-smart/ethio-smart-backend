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
import { SearchTaskersFromTranscriptionDto } from "./dto/search-taskers-from-transcription.dto";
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
    return this.aiService.semanticSearchTaskersWithTranslation(dto);
  }

  async searchTaskersFromTranscription(
    @Body() dto: SearchTaskersFromTranscriptionDto,
  ) {
    return this.aiService.searchTaskersFromTranscription(dto);
  }

  @Post("match-taskers")
  async matchTaskersFromProfile(@Body() dto: CreateTaskerProfileDto) {
    return this.aiService.matchTaskersFromProfile(dto);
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
        resume: {
          Name: "Abel Tesfaye",
          Phone: "+251911223344",
          Location: "Addis Ababa",
          Summary:
            "Reliable electrician specializing in house wiring and installation work.",
          Experience: [
            {
              title: "Electrical Installation",
              location: "Arada, Addis Ababa",
              date: "2026-04",
              description: "Installed residential wiring and lighting system.",
            },
          ],
          Certifications: [
            "Level IV Electrical Certification",
            "Safety and Compliance Training",
          ],
          Services: ["House wiring", "Electrical installation"],
          Languages: ["Amharic", "English"],
          Rating: "4.8/5 from 126 reviews",
          "Users Served": 94,
          Availability: "Available",
          Education: "N/A",
        },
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
        resume: {
          Name: "Abel Tesfaye",
          Phone: "+251911223344",
          Location: "Addis Ababa",
          Summary:
            "Reliable electrician specializing in house wiring and installation work.",
          Experience: [
            {
              title: "Electrical Installation",
              location: "Arada, Addis Ababa",
              date: "2026-04",
              description: "Installed residential wiring and lighting system.",
            },
          ],
          Certifications: [
            "Level IV Electrical Certification",
            "Safety and Compliance Training",
          ],
          Services: ["House wiring", "Electrical installation"],
          Languages: ["Amharic", "English"],
          Rating: "4.8/5 from 126 reviews",
          "Users Served": 94,
          Availability: "Available",
          Education: "N/A",
        },
      },
    },
  })
  async getTaskerResume(@Param("taskerId") taskerId: string) {
    const resume = await this.resumeService.generateResumeForTasker(taskerId);
    return { resume };
  }

  @Post("taskers/backfill-ai-artifacts")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async backfillTaskerAiArtifacts(
    @Req() req: { user?: { userId?: string; id?: string } },
    @Body() dto: { taskerId?: string; userId?: string } = {},
  ) {
    return this.aiService.backfillTaskerAiArtifacts({
      ...dto,
      userId: dto.userId ?? req.user?.userId ?? req.user?.id,
    });
  }
}
