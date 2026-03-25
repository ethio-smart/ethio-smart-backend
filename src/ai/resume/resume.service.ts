import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../../prisma/prisma.service";
import { IAiProvider } from "../interfaces/ai.interface";

type ResumeProfile = {
  name: string;
  skills: string[];
  experience: string;
  bio?: string;
  location?: string;
  languages?: string[];
  services?: string[];
  workDelivered?: string[];
  rating?: number;
  totalReviews?: number;
  usersServed?: number;
  availability?: boolean;
  projects?: string[];
  education?: string;
};

export type ResumeJson = {
  Name: string;
  Location: string;
  Summary: string;
  Experience: string;
  Services: string[];
  "Works Delivered": string[];
  Languages: string[];
  Rating: string;
  "Users Served": number;
  Availability: string;
  Education: string;
};

@Injectable()
export class ResumeService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject("AI_SERVICE") private readonly aiProvider: IAiProvider,
  ) {}

  async generateResume(profile: ResumeProfile): Promise<ResumeJson> {
    const prompt = this.buildResumePrompt(profile);
    const modelResponse = await this.aiProvider.chat(prompt);
    return this.parseAndNormalizeResumeJson(modelResponse, profile);
  }

  async generateResumeForUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        createdAt: true,
        tasker: {
          select: {
            id: true,
            bio: true,
            location: true,
            languages: true,
            rating: true,
            totalReviews: true,
            availability: true,
            createdAt: true,
            services: {
              select: {
                title: true,
                description: true,
                category: {
                  select: {
                    name: true,
                  },
                },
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

    const uniqueServedUsers = await this.prisma.booking.groupBy({
      by: ["userId"],
      where: {
        taskerId: user.tasker.id,
        status: "COMPLETED",
      },
    });

    const profile = this.buildProfileFromUser(user, uniqueServedUsers.length);
    return this.generateResume(profile);
  }

  async generateResumeForTasker(taskerId: string) {
    const tasker = await this.prisma.tasker.findUnique({
      where: { id: taskerId },
      select: {
        id: true,
        createdAt: true,
        bio: true,
        location: true,
        languages: true,
        rating: true,
        totalReviews: true,
        availability: true,
        user: {
          select: {
            email: true,
            firstName: true,
            lastName: true,
            createdAt: true,
          },
        },
        services: {
          select: {
            title: true,
            description: true,
            category: {
              select: {
                name: true,
              },
            },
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

    const uniqueServedUsers = await this.prisma.booking.groupBy({
      by: ["userId"],
      where: {
        taskerId,
        status: "COMPLETED",
      },
    });

    const profile = this.buildProfileFromTasker(
      tasker,
      uniqueServedUsers.length,
    );
    return this.generateResume(profile);
  }

  private buildResumePrompt(profile: ResumeProfile): string {
    const payload = {
      name: profile.name,
      skills: profile.skills,
      experience: profile.experience,
      bio: profile.bio ?? null,
      location: profile.location ?? null,
      languages: profile.languages ?? [],
      services: profile.services ?? [],
      workDelivered: profile.workDelivered ?? [],
      rating: profile.rating ?? null,
      totalReviews: profile.totalReviews ?? null,
      usersServed: profile.usersServed ?? 0,
      availability: profile.availability ?? null,
      projects: profile.projects ?? [],
      education: profile.education ?? null,
    };

    return [
      "Generate a professional tasker resume as JSON.",
      "Return only valid JSON, with no markdown, no prose, and no code fences.",
      "Write Summary as a detailed professional overview in 2-4 sentences (minimum 35 words).",
      "Use exactly this schema and keys:",
      "{",
      '  "Name": "string",',
      '  "Location": "string",',
      '  "Summary": "string",',
      '  "Experience": "string",',
      '  "Services": ["string"],',
      '  "Works Delivered": ["string"],',
      '  "Languages": ["string"],',
      '  "Rating": "string",',
      '  "Users Served": number,',
      '  "Availability": "Available|Unavailable|N/A",',
      '  "Education": "string"',
      "}",
      "Rules:",
      "- Keep facts aligned with the input profile.",
      "- Summary must be specific to services, experience, quality/reliability, and communication/language strengths when available.",
      "- If data is missing, use sensible defaults (for example N/A).",
      "- Do not add extra keys.",
      "Profile data:",
      JSON.stringify(payload),
    ].join("\n");
  }

  private parseAndNormalizeResumeJson(
    modelResponse: string,
    profile: ResumeProfile,
  ): ResumeJson {
    const raw = (modelResponse ?? "").trim();
    const candidatePayloads: string[] = [];

    if (raw) {
      candidatePayloads.push(raw);

      if (raw.startsWith("```")) {
        const lines = raw.split("\n");
        if (lines.length >= 3) {
          const inner = lines.slice(1, -1).join("\n").trim();
          if (inner) {
            candidatePayloads.push(inner);
          }
        }
      }

      const firstBraceIndex = raw.indexOf("{");
      const lastBraceIndex = raw.lastIndexOf("}");
      if (
        firstBraceIndex >= 0 &&
        lastBraceIndex > firstBraceIndex &&
        lastBraceIndex <= raw.length - 1
      ) {
        const objectSlice = raw.slice(firstBraceIndex, lastBraceIndex + 1);
        candidatePayloads.push(objectSlice);
      }
    }

    for (const candidate of candidatePayloads) {
      try {
        const parsed = JSON.parse(candidate) as Record<string, unknown>;
        return this.normalizeResumeJson(parsed, profile);
      } catch {
        // Try next candidate representation.
      }
    }

    throw new InternalServerErrorException(
      "AI provider returned an invalid resume JSON response",
    );
  }

  private normalizeResumeJson(
    value: Record<string, unknown>,
    profile: ResumeProfile,
  ): ResumeJson {
    const fallbackServices = this.toStringArray(profile.services);
    const fallbackWorks = this.toStringArray(profile.workDelivered);
    const fallbackLanguages = this.toStringArray(profile.languages);

    const ratingFallback =
      profile.rating !== undefined
        ? `${profile.rating}/5 from ${profile.totalReviews ?? 0} reviews`
        : "N/A";

    const availabilityFallback =
      profile.availability === true
        ? "Available"
        : profile.availability === false
          ? "Unavailable"
          : "N/A";

    const aiSummary = this.toStringValue(value["Summary"], "");

    return {
      Name: this.toStringValue(value["Name"], profile.name || "Candidate"),
      Location: this.toStringValue(
        value["Location"],
        profile.location ?? "N/A",
      ),
      Summary: this.ensureDetailedSummary(
        aiSummary,
        profile,
        fallbackServices,
        fallbackLanguages,
      ),
      Experience: this.toStringValue(
        value["Experience"],
        profile.experience || "Less than 1 year",
      ),
      Services: this.toStringArray(value["Services"], fallbackServices),
      "Works Delivered": this.toStringArray(
        value["Works Delivered"],
        fallbackWorks,
      ),
      Languages: this.toStringArray(value["Languages"], fallbackLanguages),
      Rating: this.toStringValue(value["Rating"], ratingFallback),
      "Users Served": this.toNumberValue(
        value["Users Served"],
        profile.usersServed ?? 0,
      ),
      Availability: this.normalizeAvailability(
        this.toStringValue(value["Availability"], availabilityFallback),
      ),
      Education: this.toStringValue(
        value["Education"],
        profile.education ?? "N/A",
      ),
    };
  }

  private toStringValue(value: unknown, fallback: string): string {
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    }
    return fallback;
  }

  private toStringArray(value: unknown, fallback: string[] = []): string[] {
    if (!Array.isArray(value)) {
      return fallback;
    }

    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }

  private toNumberValue(value: unknown, fallback: number): number {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === "string") {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }

    return fallback;
  }

  private normalizeAvailability(value: string): string {
    const normalized = value.trim().toLowerCase();
    if (normalized === "available") {
      return "Available";
    }
    if (normalized === "unavailable") {
      return "Unavailable";
    }
    return "N/A";
  }

  private ensureDetailedSummary(
    candidateSummary: string,
    profile: ResumeProfile,
    services: string[],
    languages: string[],
  ): string {
    const normalized = candidateSummary.trim();

    if (this.isDetailedEnoughSummary(normalized)) {
      return normalized;
    }

    return this.buildDetailedSummary(profile, services, languages);
  }

  private isDetailedEnoughSummary(summary: string): boolean {
    if (!summary) {
      return false;
    }

    const words = summary.split(/\s+/).filter(Boolean).length;
    const sentences = summary
      .split(/[.!?]+/)
      .map((part) => part.trim())
      .filter(Boolean).length;

    return words >= 35 && sentences >= 2;
  }

  private buildDetailedSummary(
    profile: ResumeProfile,
    services: string[],
    languages: string[],
  ): string {
    const roleFocus =
      services.slice(0, 3).join(", ") || "home service delivery";
    const locationText = profile.location?.trim()
      ? ` based in ${profile.location.trim()}`
      : "";

    const opening = profile.bio?.trim()
      ? profile.bio.trim()
      : `${profile.name || "This professional"} is a dependable ${profile.experience || "Less than 1 year"} tasker${locationText} focused on ${roleFocus}.`;

    const serviceLine =
      services.length > 0
        ? `Offers services such as ${services.slice(0, 5).join(", ")}, with attention to safe, clean, and timely completion.`
        : "Delivers practical, client-focused service with strong attention to safety, quality, and timely completion.";

    const communicationLine =
      languages.length > 0
        ? `Communicates effectively in ${languages.join(", ")} to understand customer needs and provide clear updates throughout each job.`
        : "Communicates clearly with clients to understand requirements and provide consistent updates throughout each project.";

    const performanceParts: string[] = [];
    if (typeof profile.rating === "number") {
      performanceParts.push(`maintains a rating of ${profile.rating}/5`);
    }
    if (typeof profile.usersServed === "number") {
      performanceParts.push(`has served ${profile.usersServed} users`);
    }
    if (profile.availability === true) {
      performanceParts.push("is currently available for new requests");
    } else if (profile.availability === false) {
      performanceParts.push("is currently unavailable for new requests");
    }

    const performanceLine =
      performanceParts.length > 0
        ? `Overall, ${profile.name || "the tasker"} ${performanceParts.join(" and ")}.`
        : "Overall, demonstrates reliability, professionalism, and a strong commitment to customer satisfaction.";

    return [opening, serviceLine, communicationLine, performanceLine]
      .map((line) => line.trim())
      .filter(Boolean)
      .join(" ");
  }

  private buildProfileFromUser(user: any, usersServed: number): ResumeProfile {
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
      0,
      new Date().getFullYear() -
        new Date(user.tasker?.createdAt ?? user.createdAt).getFullYear(),
    );
    const experience =
      experienceYears < 1
        ? "Less than 1 year"
        : `${experienceYears} ${experienceYears === 1 ? "year" : "years"}`;

    return {
      name: fullName || user.email,
      skills,
      experience,
      bio: user.tasker?.bio ?? undefined,
      location: user.tasker?.location ?? undefined,
      languages,
      services: Array.from(new Set([...serviceTitles, ...serviceCategories])),
      workDelivered: projects,
      rating: user.tasker?.rating,
      totalReviews: user.tasker?.totalReviews,
      usersServed,
      availability: user.tasker?.availability,
      projects,
      education: "N/A",
    };
  }

  private buildProfileFromTasker(
    tasker: any,
    usersServed: number,
  ): ResumeProfile {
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
      0,
      new Date().getFullYear() -
        new Date(tasker.createdAt ?? tasker.user?.createdAt).getFullYear(),
    );
    const experience =
      experienceYears < 1
        ? "Less than 1 year"
        : `${experienceYears} ${experienceYears === 1 ? "year" : "years"}`;

    return {
      name: fullName || tasker.user?.email || "Tasker",
      skills,
      experience,
      bio: tasker.bio ?? undefined,
      location: tasker.location ?? undefined,
      languages,
      services: Array.from(new Set([...serviceTitles, ...serviceCategories])),
      workDelivered: projects,
      rating: tasker.rating,
      totalReviews: tasker.totalReviews,
      usersServed,
      availability: tasker.availability,
      projects,
      education: "N/A",
    };
  }
}
