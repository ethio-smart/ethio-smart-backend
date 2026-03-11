import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { PrismaService } from "../../../prisma/prisma.service";

type ResumeProfile = {
  name: string;
  skills: string[];
  experience: string;
  projects?: string[];
  education?: string;
};

@Injectable()
export class ResumeService implements OnModuleInit {
  private readonly logger = new Logger(ResumeService.name);
  private generator: any;
  private readonly modelId = "Xenova/flan-t5-small";

  constructor(private readonly prisma: PrismaService) {}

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

  async generateResume(profile: ResumeProfile) {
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

  async generateResumeForUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        tasker: {
          include: {
            services: {
              include: {
                category: true,
              },
              orderBy: {
                createdAt: "desc",
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    if (!user.tasker) {
      throw new BadRequestException(
        "Tasker profile is required to generate a resume",
      );
    }

    const profile = this.buildProfileFromUser(user);
    return this.generateResume(profile);
  }

  async generateResumeForTasker(taskerId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { id: taskerId },
      include: {
        user: true,
        services: {
          include: {
            category: true,
          },
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!tasker) {
      throw new NotFoundException("Tasker not found");
    }

    const profile = this.buildProfileFromTasker(tasker);
    return this.generateResume(profile);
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

  private buildTemplateResume(profile: ResumeProfile) {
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
      `${profile?.experience || "N/A"} of experience with strengths in ${skills || "technology and delivery"}.`,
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

  private buildProfileFromUser(user: any): ResumeProfile {
    const fullName = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();

    const serviceTitles = (user.tasker?.services ?? [])
      .map((service: any) => service.title)
      .filter(Boolean);

    const serviceCategories = (user.tasker?.services ?? [])
      .map((service: any) => service.category?.name)
      .filter(Boolean);

    const languages = (user.tasker?.languages ?? []).filter(Boolean);

    const skills = Array.from(
      new Set([...serviceTitles, ...serviceCategories, ...languages]),
    );

    const projects = (user.tasker?.services ?? [])
      .slice(0, 5)
      .map((service: any) => {
        if (service.description) {
          return `${service.title}: ${service.description}`;
        }
        return service.title;
      })
      .filter(Boolean);

    const experienceYears = Math.max(
      1,
      new Date().getFullYear() -
        new Date(user.tasker?.createdAt ?? user.createdAt).getFullYear(),
    );

    return {
      name: fullName || user.email,
      skills,
      experience: `${experienceYears} years`,
      projects,
      education: "N/A",
    };
  }

  private buildProfileFromTasker(tasker: any): ResumeProfile {
    const fullName =
      `${tasker.user?.firstName ?? ""} ${tasker.user?.lastName ?? ""}`.trim();

    const serviceTitles = (tasker.services ?? [])
      .map((service: any) => service.title)
      .filter(Boolean);

    const serviceCategories = (tasker.services ?? [])
      .map((service: any) => service.category?.name)
      .filter(Boolean);

    const languages = (tasker.languages ?? []).filter(Boolean);

    const skills = Array.from(
      new Set([...serviceTitles, ...serviceCategories, ...languages]),
    );

    const projects = (tasker.services ?? [])
      .slice(0, 5)
      .map((service: any) => {
        if (service.description) {
          return `${service.title}: ${service.description}`;
        }
        return service.title;
      })
      .filter(Boolean);

    const experienceYears = Math.max(
      1,
      new Date().getFullYear() -
        new Date(tasker.createdAt ?? tasker.user?.createdAt).getFullYear(),
    );

    return {
      name: fullName || tasker.user?.email || "Tasker",
      skills,
      experience: `${experienceYears} years`,
      projects,
      education: "N/A",
    };
  }
}
