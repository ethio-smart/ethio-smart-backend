import { Controller, Post, Body } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { EmbeddingsService } from './embeddings/embeddings.service';
import { VectorService } from './vector/vector.service';
import { ResumeService } from './resume/resume.service';
import { v4 as uuid } from 'uuid';

@ApiTags('AI')
@Controller('ai')
export class AiController {
  constructor(
    private embeddingsService: EmbeddingsService,
    private vectorService: VectorService,
    private resumeService: ResumeService,
  ) {}

  @Post('candidate')
  async addCandidate(@Body() dto: any) {
    const id = uuid();
    const embedding = await this.embeddingsService.generateEmbedding(
      dto.skills.join(' ') + ' ' + dto.education
    );

    await this.vectorService.addCandidate(id, embedding, dto);

    return { id, message: 'Candidate stored successfully' };
  }

  @Post('job')
  async addJob(@Body() dto: any) {
    const id = uuid();
    const embedding = await this.embeddingsService.generateEmbedding(
      dto.skills.join(' ') + ' ' + dto.description
    );

    await this.vectorService.addJob(id, embedding, dto);

    return { id, message: 'Job stored successfully' };
  }

  @Post('match-candidates')
  async matchCandidates(@Body() body: { text: string }) {
    const embedding = await this.embeddingsService.generateEmbedding(body.text);
    return this.vectorService.searchCandidates(embedding, 5);
  }

  @Post('match-jobs')
  async matchJobs(@Body() body: { text: string }) {
    const embedding = await this.embeddingsService.generateEmbedding(body.text);
    return this.vectorService.searchJobs(embedding, 5);
  }

  @Post('resume')
  async generateResume(@Body() profile: any) {
    const resume = await this.resumeService.generateResume(profile);
    return { resume };
  }
}