import { Injectable, OnModuleInit } from '@nestjs/common';
import { ChromaClient } from 'chromadb';

@Injectable()
export class VectorService implements OnModuleInit {
  private client = new ChromaClient();
  private candidatesCollection;
  private jobsCollection;

  async onModuleInit() {
    this.candidatesCollection = await this.client.getOrCreateCollection({
      name: 'candidates',
    });

    this.jobsCollection = await this.client.getOrCreateCollection({
      name: 'jobs',
    });
  }

  async addCandidate(id: string, embedding: number[], metadata: any) {
    await this.candidatesCollection.add({
      ids: [id],
      embeddings: [embedding],
      metadatas: [metadata],
    });
  }

  async addJob(id: string, embedding: number[], metadata: any) {
    await this.jobsCollection.add({
      ids: [id],
      embeddings: [embedding],
      metadatas: [metadata],
    });
  }

  async searchCandidates(embedding: number[], topN = 5) {
    return this.candidatesCollection.query({
      query_embeddings: [embedding],
      n_results: topN,
    });
  }

  async searchJobs(embedding: number[], topN = 5) {
    return this.jobsCollection.query({
      query_embeddings: [embedding],
      n_results: topN,
    });
  }
}