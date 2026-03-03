import { Injectable, OnModuleInit } from '@nestjs/common';
import { pipeline } from '@huggingface/transformers';

@Injectable()
export class EmbeddingsService implements OnModuleInit {
  private extractor: any;

  async onModuleInit() {
    console.log('Loading embedding model...');
    this.extractor = await pipeline(
      'feature-extraction',
      'sentence-transformers/all-MiniLM-L6-v2'
    );
    console.log('Embedding model loaded');
  }

  async generateEmbedding(text: string): Promise<number[]> {
    const output = await this.extractor(text);

    // Mean pooling
    const tokens = output[0];
    const dims = tokens[0].length;

    const vector = new Array(dims).fill(0);

    for (const token of tokens) {
      for (let i = 0; i < dims; i++) {
        vector[i] += token[i];
      }
    }

    return vector.map(v => v / tokens.length);
  }
}