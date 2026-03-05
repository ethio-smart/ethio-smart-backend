import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { rm } from "node:fs/promises";
import { join } from "node:path";

@Injectable()
export class ResumeService implements OnModuleInit {
  private readonly logger = new Logger(ResumeService.name);
  private generator: any;
  private readonly modelId = "Xenova/flan-t5-small";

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
    this.logger.log("Loading resume model...");

    try {
      const pipeline = await this.loadPipeline();
      this.generator = await pipeline("text2text-generation", this.modelId);
      this.logger.log("Resume model loaded");
      return;
    } catch (error) {
      this.logger.warn(
        `Resume model load failed, retrying after cache cleanup: ${error}`,
      );
    }

    await this.cleanupModelCache();

    try {
      const pipeline = await this.loadPipeline();
      this.generator = await pipeline("text2text-generation", this.modelId);
      this.logger.log("Resume model loaded after cache cleanup");
    } catch (error) {
      this.generator = null;
      this.logger.error(
        `Resume model unavailable. Falling back to template output. ${error}`,
      );
    }
  }

  async generateResume(profile: any) {
    if (!this.generator) {
      return this.buildTemplateResume(profile);
    }

    const prompt = `
Generate a professional resume:

Name: ${profile.name}
Skills: ${profile.skills.join(", ")}
Experience: ${profile.experience} years
Projects: ${profile.projects?.join(", ") || ""}
Education: ${profile.education}
`;

    const output = await this.generator(prompt, {
      max_new_tokens: 300,
    });

    return output[0].generated_text;
  }

  private async cleanupModelCache() {
    const cachePath = join(
      process.cwd(),
      "node_modules",
      "@huggingface",
      "transformers",
      ".cache",
      "Xenova",
      "flan-t5-small",
    );

    try {
      await rm(cachePath, { recursive: true, force: true });
      this.logger.log("Cleared cached resume model files");
    } catch (error) {
      this.logger.warn(`Unable to clear cached resume model files: ${error}`);
    }
  }

  private buildTemplateResume(profile: any) {
    const skills = Array.isArray(profile?.skills)
      ? profile.skills.join(", ")
      : "";
    const projects = Array.isArray(profile?.projects)
      ? profile.projects.map((project: string) => `- ${project}`).join("\n")
      : "";

    return [
      `${profile?.name ?? "Candidate"}`,
      "",
      "Summary",
      `${profile?.experience ?? 0} years of experience with strengths in ${skills || "technology and delivery"}.`,
      "",
      "Skills",
      skills || "N/A",
      "",
      "Projects",
      projects || "- N/A",
      "",
      "Education",
      profile?.education ?? "N/A",
    ].join("\n");
  }
}
