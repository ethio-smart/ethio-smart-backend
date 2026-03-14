import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../../prisma/prisma.service";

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
  constructor(private readonly prisma: PrismaService) {}

  async generateResume(profile: ResumeProfile): Promise<ResumeJson> {
    return this.buildTemplateResume(profile);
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

  private buildTemplateResume(profile: ResumeProfile): ResumeJson {
    const services = Array.isArray(profile?.services) ? profile.services : [];
    const works = Array.isArray(profile?.workDelivered)
      ? profile.workDelivered
      : [];
    const languages = Array.isArray(profile?.languages)
      ? profile.languages
      : [];
    const summary = profile.bio?.trim()
      ? profile.bio.trim()
      : `${profile?.experience || "Less than 1 year"} of experience with strengths in ${services.join(", ") || "service delivery"}.`;
    const rating =
      profile.rating !== undefined
        ? `${profile.rating}/5 from ${profile.totalReviews ?? 0} reviews`
        : "N/A";
    const availability =
      profile.availability !== undefined
        ? profile.availability
          ? "Available"
          : "Unavailable"
        : "N/A";

    return {
      Name: profile?.name ?? "Candidate",
      Location: profile?.location ?? "N/A",
      Summary: summary,
      Experience: profile?.experience || "Less than 1 year",
      Services: services,
      "Works Delivered": works,
      Languages: languages,
      Rating: rating,
      "Users Served": profile.usersServed ?? 0,
      Availability: availability,
      Education: profile?.education ?? "N/A",
    };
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
