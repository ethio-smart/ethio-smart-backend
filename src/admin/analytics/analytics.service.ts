import { Injectable } from '@nestjs/common';
import { BookingStatus, PaymentStatus, TaskerStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly activeBookingStatuses: BookingStatus[] = [
    BookingStatus.AWAITING_PAYMENT,
    BookingStatus.CONFIRMED,
    BookingStatus.IN_PROGRESS,
  ];

  private readonly earningPaymentStatuses: PaymentStatus[] = [
    PaymentStatus.PAID,
    PaymentStatus.RELEASED,
  ];

  private getStartOfWeek(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  private getStartOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
  }

  private addDays(date: Date, days: number): Date {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
  }

  private addMonths(date: Date, months: number): Date {
    return new Date(
      date.getFullYear(),
      date.getMonth() + months,
      1,
      0,
      0,
      0,
      0,
    );
  }

  private async getMetricsForRange(start: Date, end: Date) {
    const dateFilter = { gte: start, lt: end };

    const [
      totalBookings,
      activeBookings,
      totalRequests,
      newTaskers,
      earningsAggregate,
    ] = await Promise.all([
      this.prisma.booking.count({ where: { createdAt: dateFilter } }),
      this.prisma.booking.count({
        where: {
          createdAt: dateFilter,
          status: { in: this.activeBookingStatuses },
        },
      }),
      this.prisma.serviceRequest.count({ where: { createdAt: dateFilter } }),
      this.prisma.tasker.count({ where: { createdAt: dateFilter } }),
      this.prisma.payment.aggregate({
        where: {
          createdAt: dateFilter,
          status: { in: this.earningPaymentStatuses },
        },
        _sum: { amount: true },
      }),
    ]);

    return {
      periodStart: start,
      periodEnd: end,
      totalBookings,
      activeBookings,
      earnings: earningsAggregate._sum.amount ?? 0,
      totalRequests,
      totalTaskers: newTaskers,
    };
  }

  async getOverview() {
    const [
      totalBookings,
      activeBookings,
      totalRequests,
      totalTaskers,
      approvedTaskers,
      earningsAggregate,
    ] = await Promise.all([
      this.prisma.booking.count(),
      this.prisma.booking.count({
        where: { status: { in: this.activeBookingStatuses } },
      }),
      this.prisma.serviceRequest.count(),
      this.prisma.tasker.count(),
      this.prisma.tasker.count({
        where: { status: TaskerStatus.APPROVED, availability: true },
      }),
      this.prisma.payment.aggregate({
        where: { status: { in: this.earningPaymentStatuses } },
        _sum: { amount: true },
      }),
    ]);

    return {
      totals: {
        totalBookings,
        activeBookings,
        earnings: earningsAggregate._sum.amount ?? 0,
        totalRequests,
        totalTaskers,
        approvedTaskers,
      },
    };
  }

  async getCurrentWeekMetrics() {
    const now = new Date();
    const weekStart = this.getStartOfWeek(now);
    const weekEnd = this.addDays(weekStart, 7);
    return this.getMetricsForRange(weekStart, weekEnd);
  }

  async getCurrentMonthMetrics() {
    const now = new Date();
    const monthStart = this.getStartOfMonth(now);
    const monthEnd = this.addMonths(monthStart, 1);
    return this.getMetricsForRange(monthStart, monthEnd);
  }

  async getWeeklySeries(weeks = 8) {
    const safeWeeks = Number.isFinite(weeks)
      ? Math.min(Math.max(weeks, 1), 52)
      : 8;
    const now = new Date();
    const currentWeekStart = this.getStartOfWeek(now);

    const ranges = Array.from({ length: safeWeeks }, (_, index) => {
      const offset = safeWeeks - index - 1;
      const start = this.addDays(currentWeekStart, -offset * 7);
      const end = this.addDays(start, 7);
      return { label: `week-${index + 1}`, start, end };
    });

    const data = await Promise.all(
      ranges.map(async (range) => ({
        label: range.label,
        ...(await this.getMetricsForRange(range.start, range.end)),
      })),
    );

    return { weeks: safeWeeks, data };
  }

  async getMonthlySeries(months = 6) {
    const safeMonths = Number.isFinite(months)
      ? Math.min(Math.max(months, 1), 24)
      : 6;
    const now = new Date();
    const currentMonthStart = this.getStartOfMonth(now);

    const ranges = Array.from({ length: safeMonths }, (_, index) => {
      const offset = safeMonths - index - 1;
      const start = this.addMonths(currentMonthStart, -offset);
      const end = this.addMonths(start, 1);
      return { label: `month-${index + 1}`, start, end };
    });

    const data = await Promise.all(
      ranges.map(async (range) => ({
        label: range.label,
        ...(await this.getMetricsForRange(range.start, range.end)),
      })),
    );

    return { months: safeMonths, data };
  }
}
