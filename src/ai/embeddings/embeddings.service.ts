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

    const output = await this.extractor(normalizedText);

    // Mean pooling
    const tokens = output?.[0];
    if (!Array.isArray(tokens) || tokens.length === 0) {
      return [];
    }

    const dims = tokens[0]?.length;
    if (!dims || dims <= 0) {
      return [];
    }

    const vector = new Array(dims).fill(0);

    for (const token of tokens) {
      for (let i = 0; i < dims; i++) {
        const value = Number(token[i]);
        if (!Number.isFinite(value)) {
          throw new Error("Embedding contains non-finite token values");
        }

        vector[i] += value;
      }
    }

    return vector.map((v) => {
      const averaged = v / tokens.length;
      if (!Number.isFinite(averaged)) {
        throw new Error("Embedding contains non-finite values");
      }

      return averaged;
    });
  }
}
