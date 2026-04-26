import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Post,
  UseGuards,
  Request,
} from "@nestjs/common";
import { UsersService } from "./users.service";
import { BookingsService } from "../../bookings/bookings.service";
import { JwtAuthGuard } from "src/auth/jwt-auth.guard";
import { UpdateTaskerDto } from "./dto/update-tasker.dto";
import { BackfillTaskerEmbeddingsDto } from "./dto/backfill-tasker-embeddings.dto";
import { CreateOfficerDto } from "./dto/create-officer.dto";

@Controller("admin")
@UseGuards(JwtAuthGuard) // only authenticated admins
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly bookingService: BookingsService,
  ) {}

  // ----------------- USER ENDPOINTS -----------------
  @Get("users")
  getAllUsers() {
    return this.usersService.getAllUsers();
  }

  @Get("user/:userId")
  getSingleUser(@Param("userId") userId: string) {
    return this.usersService.getUserById(userId);
  }

  @Get("user/:userId/overview")
  getUserOverviewByUserId(@Param("userId") userId: string) {
    return this.usersService.getUserOverviewByUserId(userId);
  }

  // @Patch('user/:userId')
  // updateUser(
  //   @Param('userId') userId: string,
  //   @Body() dto: UpdateUserDto,
  // ) {
  //   return this.usersService.updateUser(userId, dto);
  // }

  // ----------------- TASKER ENDPOINTS -----------------
  @Get("taskers")
  getAllTaskers() {
    return this.usersService.getAllTaskers();
  }

  @Get("taskers/pending")
  getAllPendingTaskers() {
    return this.usersService.getAllPendingTaskers();
  }
  @Get("taskers/rejected")
  getAllrejectedTaskers() {
    return this.usersService.getAllrejectedTaskers();
  }
  @Get("tasker/:taskerId")
  getSingleTasker(@Param("taskerId") taskerId: string) {
    return this.usersService.getTaskerById(taskerId);
  }

  @Patch("tasker/:taskerId/verify")
  verifyTasker(@Param("taskerId") taskerId: string) {
    return this.usersService.verifyTasker(taskerId);
  }

  @Patch("tasker/:taskerId/reject")
  rejectTasker(@Param("taskerId") taskerId: string) {
    return this.usersService.rejectTasker(taskerId);
  }

  @Patch("tasker/:taskerId/suspend")
  suspendTasker(@Param("taskerId") taskerId: string) {
    return this.usersService.suspendTasker(taskerId);
  }
  @Patch("tasker/:taskerId/unsuspend")
  unsuspendTasker(@Param("taskerId") taskerId: string) {
    return this.usersService.unsuspendTasker(taskerId);
  }

  @Patch("tasker/:taskerId")
  updateTasker(
    @Param("taskerId") taskerId: string,
    @Body() dto: UpdateTaskerDto,
  ) {
    return this.usersService.updateTasker(taskerId, dto);
  }

  @Post("taskers/embeddings/backfill")
  backfillTaskerEmbeddings(@Body()dto: BackfillTaskerEmbeddingsDto = {},) {
    return this.usersService.backfillTaskerEmbeddings(dto);
  }


  // ----------------- ADMIN PROFILE -----------------
  @Get("me")
  getMe(@Request() req) {
    return this.usersService.getProfile(req.user.userId);
  }

  // ----------------- OFFICER ENDPOINTS -----------------
  @Post("officers")
  createOfficer(@Body() dto: CreateOfficerDto) {
    return this.usersService.createOfficer(dto);
  }

  @Get("officers")
  getAllOfficers() {
    return this.usersService.getAllOfficers();
  }

  @Get("officers/:officerId")
  getSingleOfficer(@Param("officerId") officerId: string) {
    return this.usersService.getOfficerById(officerId);
  }

  @Get("bookings")
  getAllBookings() {
    return this.bookingService.getBookings();
  }

  @Get("bookings/:id")
  getBookingById(@Param("id") id: string) {
    return this.bookingService.getBookingById(id);
  }
}
