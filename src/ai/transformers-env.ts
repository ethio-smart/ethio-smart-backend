import { join } from "node:path";

const MODEL_CACHE_ROOT = join(process.cwd(), ".cache", "huggingface");

export function getTransformersCacheRoot(): string {
  return MODEL_CACHE_ROOT;
}

export function configureTransformersEnv(env: {
  allowLocalModels: boolean;
  useBrowserCache: boolean;
  localModelPath?: string;
  backends: {
    onnx?: {
      wasm?: {
        numThreads?: number;
        proxy?: boolean;
      };
    };
  };
}) {
  process.env.HF_ONNXRUNTIME_NODE = "false";
  process.env.HF_HOME ??= MODEL_CACHE_ROOT;
  process.env.HF_HUB_CACHE ??= join(MODEL_CACHE_ROOT, "hub");
  process.env.HUGGINGFACE_HUB_CACHE ??= process.env.HF_HUB_CACHE;
  process.env.TRANSFORMERS_CACHE ??= join(MODEL_CACHE_ROOT, "transformers");

  env.allowLocalModels = true;
  env.useBrowserCache = false;
  env.localModelPath = MODEL_CACHE_ROOT;
  env.backends.onnx = {
    wasm: { numThreads: 1, proxy: false },
  };

  return MODEL_CACHE_ROOT;
}
