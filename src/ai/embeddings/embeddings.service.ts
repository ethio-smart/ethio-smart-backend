import { Injectable, OnModuleInit } from "@nestjs/common";

@Injectable()
export class EmbeddingsService implements OnModuleInit {
  private extractor: any;

  private async loadPipeline() {
    process.env.HF_ONNXRUNTIME_NODE = "false";

    const { env, pipeline } = await import("@huggingface/transformers");

    env.allowLocalModels = true;
    env.useBrowserCache = false;
    env.backends.onnx = {
      wasm: { numThreads: 1, proxy: false },
    };

    return pipeline;
  }

  async onModuleInit() {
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

    const vector = this.extractVector(output);
    if (vector.length === 0) {
      return [];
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
        return output[0].map((value) => Number(value));
      }

      return output.map((value) => Number(value));
    }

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
      const hidden = dims[dims.length - 1];
      if (!hidden || hidden <= 0 || data.length < hidden) {
        return [];
      }

      return data.slice(0, hidden);
    }

    return [];
  }
}
