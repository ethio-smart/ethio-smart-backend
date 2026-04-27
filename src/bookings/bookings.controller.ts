import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BookingsService } from './bookings.service';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateBookingDateDto } from './dto/updateBookingDate.dto';
import { ExecuteBookingPayoutDto } from "./dto/execute-booking-payout.dto";

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  getBookingById(@Req() req, @Param('id') id: string) {
    const userId = req.user.userId;
    return this.bookingsService.getBookingByIdForUser(userId, id);
  }

  
  @Get('/user/me')
  @UseGuards(JwtAuthGuard)
  getMyBookings(@Req() req) {
    const userId = req.user.userId;
    return this.bookingsService.getBookingsForUser(userId);
  }

  // TASKER: list bookings assigned to me
  @Get('tasker/me')
  @UseGuards(JwtAuthGuard)
  getMyTaskerBookings(@Req() req) {
    const taskerId = req.user.taskerId;
    return this.bookingsService.getBookingsForTasker(taskerId);
  }

  // TASKER: list completed bookings that are ready for payout
  @Get('tasker/me/payouts')
  @UseGuards(JwtAuthGuard)
  getCompletedForPayout(@Req() req) {
    const taskerId = req.user.taskerId;
    return this.bookingsService.getCompletedBookingsForPayout(taskerId);
  }


  // TASKER: update booking lifecycle status (e.g. IN_PROGRESS, COMPLETED)
  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  updateStatus(
    @Req() req,
    @Param('id') id: string,
    @Body() dto: UpdateBookingStatusDto,
  ) {
    const taskerId = req.user.taskerId;
    return this.bookingsService.updateStatus(taskerId, id, dto.status);
  }

@Patch(':id/reschedule')
@UseGuards(JwtAuthGuard)
updateSchedule(
  @Req() req,
  @Param('id') id: string,
  @Body() dto: UpdateBookingDateDto,
) {
  const userId = req.user.userId;
  return this.bookingsService.updateSchedule(
    userId,
    id,
    dto.preferedDate,
  );
}


  // CUSTOMER: initialize a payment for a booking using the existing payment module
  @Post(':id/pay')
  @UseGuards(JwtAuthGuard)
  initializePayment(@Req() req, @Param('id') id: string, @Body() paymentData: any) {
    const userId = req.user.userId;
    return this.bookingsService.initializePaymentForBooking(
      userId,
      id,
      paymentData,
    );
  }

  // TASKER/ADMIN: execute payout (transfer) for a completed+paid booking
  @Post(":id/payout")
  @UseGuards(JwtAuthGuard)
  executePayout(@Req() req, @Param("id") id: string, @Body() dto: ExecuteBookingPayoutDto) {
    const userId = req.user.userId;
    const role = req.user.role;
    return this.bookingsService.executePayoutForBooking(userId, role, id, dto);
  }

  @Post(':id/review')
  @UseGuards(JwtAuthGuard)
  createReview(@Req() req, @Param('id') id: string, @Body() dto: CreateReviewDto) {
    const userId = req.user.userId;
    return this.bookingsService.createReview(userId, id, dto);
  }


  @Get('tasker/:taskerId/reviews')
  getTaskerReviews(@Param('taskerId') taskerId: string) {
    return this.bookingsService.getTaskerReviews(taskerId);
  }
}
