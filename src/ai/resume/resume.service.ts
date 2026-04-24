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
  phone?: string;
  skills: string[];
  experience: ExperienceEntry[];
  certifications: string[];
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

type TopReviewedExperience = {
  serviceTitle: string;
  location: string;
  completionDate: Date;
  description: string;
  rating: number;
  hasReview: boolean;
};

export type ExperienceEntry = {
  title: string;
  location: string;
  date: string;
  description: string;
};

export type ResumeJson = {
  Name: string;
  Phone: string;
  Location: string;
  Summary: string;
  Experience: ExperienceEntry[];
  Certifications: string[];
  Services: string[];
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
        phone: true,
        firstName: true,
        lastName: true,
        createdAt: true,
        tasker: {
          select: {
            id: true,
            bio: true,
            location: true,
            languages: true,
            certifications: true,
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

    const topReviewedExperiences = await this.getTopReviewedExperiences(
      user.tasker.id,
    );

    const profile = this.buildProfileFromUser(
      user,
      uniqueServedUsers.length,
      topReviewedExperiences,
    );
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
        certifications: true,
        rating: true,
        totalReviews: true,
        availability: true,
        user: {
          select: {
            email: true,
            phone: true,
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

    const topReviewedExperiences = await this.getTopReviewedExperiences(
      tasker.id,
    );

    const profile = this.buildProfileFromTasker(
      tasker,
      uniqueServedUsers.length,
      topReviewedExperiences,
    );
    return this.generateResume(profile);
  }

  private buildResumePrompt(profile: ResumeProfile): string {
    const payload = {
      name: profile.name,
      phone: profile.phone ?? null,
      skills: profile.skills,
      experience: profile.experience,
      certifications: profile.certifications ?? [],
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
      "Write Summary as a detailed professional overview in 2-4 sentences (minimum 35 words). Do not list service categories verbatim.",
      "Write Experience as an array of up to 5 objects sorted by recency and review quality, each with title, location, date (YYYY-MM), and description.",
      "If there are no completed works, set Experience to an empty array [].",
      "Certifications must be an array of certification or training names; use an empty array if none are available.",
      "Use exactly this schema and keys:",
      "{",
      '  "Name": "string",',
      '  "Phone": "string",',
      '  "Location": "string",',
      '  "Summary": "string",',
      '  "Experience": [{"title":"string","location":"string","date":"string","description":"string"}],',
      '  "Certifications": ["string"],',
      '  "Services": ["string"],',
      '  "Languages": ["string"],',
      '  "Rating": "string",',
      '  "Users Served": number,',
      '  "Availability": "Available|Unavailable|N/A",',
      '  "Education": "string"',
      "}",
      "Rules:",
      "- Keep facts aligned with the input profile.",
      "- Summary must be specific to completed work, quality/reliability, and communication/language strengths when available.",
      "- Experience entries must use concise completed-work details and max two-line descriptions.",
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
      Phone: this.toStringValue(value["Phone"], profile.phone ?? "N/A"),
      Location: this.toStringValue(
        value["Location"],
        profile.location ?? "N/A",
      ),
      Summary: this.ensureDetailedSummary(
        aiSummary,
        profile,
        fallbackWorks,
        fallbackLanguages,
      ),
      Experience: profile.experience,
      Certifications: this.toStringArray(
        value["Certifications"],
        this.toStringArray(profile.certifications),
      ),
      Services: this.toStringArray(value["Services"], fallbackServices),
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
    workHighlights: string[],
    languages: string[],
  ): string {
    const normalized = candidateSummary.trim();

    if (this.isDetailedEnoughSummary(normalized)) {
      return normalized;
    }

    return this.buildDetailedSummary(profile, workHighlights, languages);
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
    workHighlights: string[],
    languages: string[],
  ): string {
    const roleFocus =
      workHighlights.slice(0, 3).join(", ") || "practical service delivery";
    const locationText = profile.location?.trim()
      ? ` based in ${profile.location.trim()}`
      : "";

    const opening = profile.bio?.trim()
      ? profile.bio.trim()
      : `${profile.name || "This professional"} is a dependable tasker${locationText} focused on ${roleFocus}.`;

    const serviceLine =
      workHighlights.length > 0
        ? `Recent completed work includes ${workHighlights.slice(0, 5).join(", ")}, with attention to safe, clean, and timely completion.`
        : "Delivers practical, client-focused work with strong attention to safety, quality, and timely completion.";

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

  private buildProfileFromUser(
    user: any,
    usersServed: number,
    topReviewedExperiences: TopReviewedExperience[],
  ): ResumeProfile {
    const fullName = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();

    const serviceTitles = (user.tasker?.services ?? [])
      .map((service: any) => service.title)
      .filter(Boolean);

    const languages = (user.tasker?.languages ?? []).filter(Boolean);

    const skills = Array.from(new Set([...serviceTitles, ...languages]));

    const projects = (user.tasker?.services ?? [])
      .slice(0, 5)
      .map((service: any) => {
        if (service.description) {
          return service.description.trim();
        }
        return service.title?.trim();
      })
      .filter(Boolean);

    const experience = this.buildStructuredExperience(topReviewedExperiences);
    const workHighlights =
      topReviewedExperiences.length > 0
        ? topReviewedExperiences.map((item) => item.description)
        : projects;

    return {
      name: fullName || user.email,
      phone: user.phone ?? undefined,
      skills,
      experience,
      certifications: this.toStringArray(user.tasker?.certifications),
      bio: user.tasker?.bio ?? undefined,
      location: user.tasker?.location ?? undefined,
      languages,
      services: Array.from(new Set(serviceTitles)),
      workDelivered: workHighlights,
      rating: user.tasker?.rating,
      totalReviews: user.tasker?.totalReviews,
      usersServed,
      availability: user.tasker?.availability,
      projects: workHighlights,
      education: "N/A",
    };
  }

  private buildProfileFromTasker(
    tasker: any,
    usersServed: number,
    topReviewedExperiences: TopReviewedExperience[],
  ): ResumeProfile {
    const fullName =
      `${tasker.user?.firstName ?? ""} ${tasker.user?.lastName ?? ""}`.trim();

    const serviceTitles = (tasker.services ?? [])
      .map((service: any) => service.title)
      .filter(Boolean);

    const languages = (tasker.languages ?? []).filter(Boolean);

    const skills = Array.from(new Set([...serviceTitles, ...languages]));

    const projects = (tasker.services ?? [])
      .slice(0, 5)
      .map((service: any) => {
        if (service.description) {
          return service.description.trim();
        }
        return service.title?.trim();
      })
      .filter(Boolean);

    const experience = this.buildStructuredExperience(topReviewedExperiences);
    const workHighlights =
      topReviewedExperiences.length > 0
        ? topReviewedExperiences.map((item) => item.description)
        : projects;

    return {
      name: fullName || tasker.user?.email || "Tasker",
      phone: tasker.user?.phone ?? undefined,
      skills,
      experience,
      certifications: this.toStringArray(tasker.certifications),
      bio: tasker.bio ?? undefined,
      location: tasker.location ?? undefined,
      languages,
      services: Array.from(new Set(serviceTitles)),
      workDelivered: workHighlights,
      rating: tasker.rating,
      totalReviews: tasker.totalReviews,
      usersServed,
      availability: tasker.availability,
      projects: workHighlights,
      education: "N/A",
    };
  }

  private async getTopReviewedExperiences(
    taskerId: string,
  ): Promise<TopReviewedExperience[]> {
    const completedBookings = await this.prisma.booking.findMany({
      where: {
        taskerId,
        status: "COMPLETED",
      },
      select: {
        updatedAt: true,
        TaskCompletion: {
          where: {
            status: "ACCEPTED",
          },
          select: {
            createdAt: true,
          },
          orderBy: {
            createdAt: "desc",
          },
          take: 1,
        },
        serviceRequest: {
          select: {
            tittle: true,
            description: true,
            location: true,
            category: {
              select: {
                name: true,
              },
            },
          },
        },
        review: {
          select: {
            rating: true,
            comment: true,
            createdAt: true,
          },
        },
      },
      take: 60,
    });

    return completedBookings
      .map((booking) => {
        const serviceTitle =
          booking.serviceRequest?.tittle?.trim() ||
          booking.serviceRequest?.category?.name?.trim() ||
          "Service Task";

        const location = booking.serviceRequest?.location?.trim() || "N/A";
        const completionDate =
          booking.TaskCompletion?.[0]?.createdAt ??
          booking.review?.createdAt ??
          booking.updatedAt ??
          new Date();

        const description = this.toTwoLineDescription(
          booking.serviceRequest?.description,
          booking.review?.comment,
        );

        return {
          serviceTitle,
          location,
          completionDate,
          description,
          rating: Number(booking.review?.rating ?? 0),
          hasReview: Boolean(booking.review),
        };
      })
      .sort((a, b) => {
        const dateDelta =
          b.completionDate.getTime() - a.completionDate.getTime();
        if (dateDelta !== 0) {
          return dateDelta;
        }

        if (b.rating !== a.rating) {
          return b.rating - a.rating;
        }

        if (a.hasReview !== b.hasReview) {
          return Number(b.hasReview) - Number(a.hasReview);
        }

        return 0;
      })
      .slice(0, 5);
  }

  private buildStructuredExperience(
    experiences: TopReviewedExperience[],
  ): ExperienceEntry[] {
    if (experiences.length === 0) {
      return [];
    }

    return experiences
      .map((experience) => {
        const completedAt = this.formatCompletionDate(
          experience.completionDate,
        );

        return {
          title: experience.serviceTitle,
          location: experience.location,
          date: completedAt,
          description: experience.description,
        };
      })
      .slice(0, 5);
  }

  private formatCompletionDate(date: Date): string {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, "0");
    return `${year}-${month}`;
  }

  private toTwoLineDescription(
    serviceDescription?: string | null,
    reviewComment?: string | null,
  ): string {
    const base =
      serviceDescription?.trim() ||
      reviewComment?.trim() ||
      "Completed the requested service with quality and timely delivery.";

    const flattened = base.replace(/\s+/g, " ").trim();

    if (flattened.length <= 180) {
      return flattened;
    }

    return `${flattened.slice(0, 177).trimEnd()}...`;
  }
}
