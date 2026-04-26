import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Request,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import { diskStorage } from "multer";
import { extname, join } from "path";
import { mkdirSync } from "fs";
import { UsersService } from "./users.service";
import { CreateTaskerDto } from "./dto/create-tasker.dto";
import { JwtAuthGuard } from "src/auth/jwt-auth.guard";

@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get("me")
  @UseGuards(JwtAuthGuard)
  getMe(@Request() req) {
    console.log(req.user);

    return this.usersService.getProfile(req.user.userId);
  }

  @Post("tasker")
  @UseGuards(JwtAuthGuard)
  createTasker(@Request() req, @Body() dto: CreateTaskerDto) {
    return this.usersService.createTasker(req.user.userId, dto);
  }

  @Post("tasker/certifications/upload")
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FilesInterceptor("certifications", 10, {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          const uploadPath = join(process.cwd(), "uploads", "certifications");
          mkdirSync(uploadPath, { recursive: true });
          cb(null, uploadPath);
        },
        filename: (_req, file, cb) => {
          const timestamp = Date.now();
          const random = Math.floor(Math.random() * 1_000_000);
          const extension = extname(file.originalname);
          cb(null, `cert-${timestamp}-${random}${extension}`);
        },
      }),
      fileFilter: (_req, file, cb) => {
        const allowed = [
          "application/pdf",
          "image/jpeg",
          "image/png",
          "image/webp",
        ];

        if (!allowed.includes(file.mimetype)) {
          return cb(
            new BadRequestException(
              "Only PDF/JPG/PNG/WEBP certification files are allowed",
            ),
            false,
          );
        }

        cb(null, true);
      },
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  uploadCertifications(
    @Request() req,
    @UploadedFiles() files: Array<{ filename: string }>,
  ) {
    return this.usersService.uploadCertifications(req.user.userId, files ?? []);
  }

  @Get("taskers/category/:categoryId")
  getTaskersByCategory(@Param("categoryId") categoryId: string) {
    return this.usersService.getTaskersByCategory(categoryId);
  }
  @Get("taskers/topRated")
  getTaskersByRating() {
    return this.usersService.getTaskersByRating();
  }

  @Get("taskers/overview")
  @UseGuards(JwtAuthGuard)
  getOverview(@Request() req) {
    return this.usersService.getOverviewByUserId(req.user.userId);
  }
  @Get("users/overview")
  @UseGuards(JwtAuthGuard)
  getUserOverviewByUserId(@Request() req) {
    return this.usersService.getUserOverviewByUserId(req.user.userId);
  }

  @Get("taskers/:taskerId")
  getTaskerProfile(@Param("taskerId") taskerId: string) {
    return this.usersService.getTaskerById(taskerId);
  }
}
