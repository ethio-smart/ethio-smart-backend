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

    return vector.map((v) => v / tokens.length);
  }
}
