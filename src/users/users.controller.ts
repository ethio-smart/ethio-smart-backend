import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Request,
  UseGuards,
} from "@nestjs/common";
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

  @Get("taskers/category/:categoryId")
  getTaskersByCategory(@Param("categoryId") categoryId: string) {
    return this.usersService.getTaskersByCategory(categoryId);
  }
  @Get("taskers/topRated")
  getTaskersByRating() {
    return this.usersService.getTaskersByRating();
  }

  @Get("taskers/:taskerId")
  getTaskerProfile(@Param("taskerId") taskerId: string) {
    return this.usersService.getTaskerById(taskerId);
  }

  @Get("taskers/overview")
  @UseGuards(JwtAuthGuard)
  getOverview(@Request() req) {
    return this.usersService.getOverviewByUserId(req.user.userId);
  }
}
