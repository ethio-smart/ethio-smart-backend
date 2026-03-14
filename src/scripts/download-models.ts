import { mkdir } from "node:fs/promises";
import {
  configureTransformersEnv,
  getTransformersCacheRoot,
} from "../ai/transformers-env";

async function download() {
  const { env, pipeline } = await import("@huggingface/transformers");
  const cacheRoot = configureTransformersEnv(env);

  await mkdir(getTransformersCacheRoot(), { recursive: true });

  console.log(`Pre-downloading models into ${cacheRoot}...`);

  await pipeline("text2text-generation", "Xenova/flan-t5-small");
  await pipeline(
    "feature-extraction",
    "sentence-transformers/all-MiniLM-L6-v2",
  );

  console.log("Transformer models downloaded successfully.");
}

download().catch((error) => {
  console.error("Failed to pre-download transformer models.", error);
  process.exitCode = 1;
});
