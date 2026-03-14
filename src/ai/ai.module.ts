import { Module } from "@nestjs/common";
import { AiService } from "./ai.service";
import { AiController } from "./ai.controller";
import { EmbeddingsService } from "./embeddings/embeddings.service";
import { ResumeService } from "./resume/resume.service";

@Module({
  controllers: [AiController],
  providers: [AiService, EmbeddingsService, ResumeService],
  exports: [AiService],
})
export class AiModule {}
