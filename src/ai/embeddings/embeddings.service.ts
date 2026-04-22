import { Injectable, OnModuleInit } from "@nestjs/common";
import { configureTransformersEnv } from "../transformers-env";

@Injectable()
export class EmbeddingsService implements OnModuleInit {
  private extractor: any;

  private async loadPipeline() {
    const { env, pipeline } = await import("@huggingface/transformers");

    configureTransformersEnv(env);

    return pipeline;
  }

  async onModuleInit() {
    // Load once at startup to avoid first-request latency during embedding generation.
    console.log("Loading embedding model...");
    const pipeline = await this.loadPipeline();
    this.extractor = await pipeline(
      "feature-extraction",
      "sentence-transformers/all-MiniLM-L6-v2",
    );
    console.log("Embedding model loaded");
  }

  async generateEmbedding(text: string): Promise<number[]> {
    if (!this.extractor) {
      throw new Error("Embedding model is not initialized");
    }

    const normalizedText = text?.trim();
    if (!normalizedText) {
      return [];
    }

    const output = await this.extractor(normalizedText, {
      pooling: "mean",
      normalize: false,
    });

    let vector = this.extractVector(output);

    // Some runtimes ignore pooling options and return token-level outputs.
    // Retry with raw output and perform manual mean pooling when needed.
    if (vector.length === 0) {
      const rawOutput = await this.extractor(normalizedText);
      vector = this.extractVector(rawOutput);

      if (vector.length === 0) {
        const tokenMatrix = this.extractTokenMatrix(rawOutput);
        vector = this.meanPool(tokenMatrix);
      }
    }

    for (const value of vector) {
      if (!Number.isFinite(value)) {
        throw new Error("Embedding contains non-finite values");
      }
    }

    return vector;
  }

  private extractVector(output: any): number[] {
    if (!output) {
      return [];
    }

    if (Array.isArray(output)) {
      if (output.length === 0) {
        return [];
      }

      if (Array.isArray(output[0])) {
        const first = output[0] as unknown[];
        if (Array.isArray(first[0])) {
          return (first[0] as unknown[]).map((value) => Number(value));
        }

        return first.map((value) => Number(value));
      }

      return output.map((value) => Number(value));
    }

    // @huggingface/transformers may return typed tensor-like objects in Node.
    const tensorLike = output as {
      data?: ArrayLike<number>;
      dims?: number[];
      tolist?: () => unknown;
    };

    if (typeof tensorLike.tolist === "function") {
      const listed = tensorLike.tolist();
      if (Array.isArray(listed)) {
        if (listed.length === 0) {
          return [];
        }

        if (Array.isArray(listed[0])) {
          return (listed[0] as unknown[]).map((value) => Number(value));
        }

        return listed.map((value) => Number(value));
      }
    }

    if (!tensorLike.data || !Array.isArray(tensorLike.dims)) {
      return [];
    }

    const data = Array.from(tensorLike.data, (value) => Number(value));
    const dims = tensorLike.dims;

    if (dims.length === 1) {
      return data;
    }

    if (dims.length >= 2) {
      // For [batch, hidden] or [batch, seq, hidden], take the first hidden-size slice.
      const hidden = dims[dims.length - 1];
      if (!hidden || hidden <= 0 || data.length < hidden) {
        return [];
      }

      return data.slice(0, hidden);
    }

    return [];
  }

  private extractTokenMatrix(output: any): number[][] {
    if (!output) {
      return [];
    }

    if (Array.isArray(output) && Array.isArray(output[0])) {
      const firstBatch = output[0] as unknown[];
      if (Array.isArray(firstBatch[0])) {
        return (firstBatch as unknown[][]).map((token) =>
          token.map((value) => Number(value)),
        );
      }
    }

    const tensorLike = output as {
      data?: ArrayLike<number>;
      dims?: number[];
    };

    if (!tensorLike.data || !Array.isArray(tensorLike.dims)) {
      return [];
    }

    const dims = tensorLike.dims;
    if (dims.length < 3) {
      return [];
    }

    const seqLen = dims[dims.length - 2];
    const hidden = dims[dims.length - 1];
    const data = Array.from(tensorLike.data, (value) => Number(value));

    if (!seqLen || !hidden || data.length < seqLen * hidden) {
      return [];
    }

    // Reshape the first batch from flat tensor data into [seqLen, hidden].
    const matrix: number[][] = [];
    for (let tokenIndex = 0; tokenIndex < seqLen; tokenIndex++) {
      const start = tokenIndex * hidden;
      matrix.push(data.slice(start, start + hidden));
    }

    return matrix;
  }

  private meanPool(tokens: number[][]): number[] {
    if (!Array.isArray(tokens) || tokens.length === 0) {
      return [];
    }

    const dims = tokens[0]?.length ?? 0;
    if (!dims) {
      return [];
    }

    const vector = new Array(dims).fill(0);
    for (const token of tokens) {
      if (!Array.isArray(token) || token.length !== dims) {
        return [];
      }

      for (let i = 0; i < dims; i++) {
        vector[i] += Number(token[i]);
      }
    }

    return vector.map((value) => value / tokens.length);
  }
}
