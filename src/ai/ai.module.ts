import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { AiController } from './ai.controller';
import { EmbeddingsService } from './embeddings/embeddings.service';
import { VectorService } from './vector/vector.service';
import { ResumeService } from './resume/resume.service';

@Module({
  controllers: [AiController],
  providers: [AiService, EmbeddingsService, VectorService, ResumeService],
})
export class AiModule {}
