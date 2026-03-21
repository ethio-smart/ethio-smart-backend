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

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  // CUSTOMER: list my bookings
  @Get('me')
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

  // PUBLIC: get a single booking (basic info)
  // (Removed from controller to match "tasker accept -> booking created" flow.)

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
}
