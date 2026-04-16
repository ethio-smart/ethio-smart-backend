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
import { DisputesService } from './disputes.service';
import { CreateDisputeDto } from './dto/create-dispute.dto';
import { ResolveDisputeDto } from './dto/resolve-dispute.dto';

@Controller()
export class DisputesController {
  constructor(private readonly disputesService: DisputesService) {}

  @Post('disputes')
  @UseGuards(JwtAuthGuard)
  createDispute(@Req() req, @Body() dto: CreateDisputeDto) {
    const userId = req.user.userId;
    return this.disputesService.createDispute(userId, dto);
  }

  @Get('disputes/me')
  @UseGuards(JwtAuthGuard)
  getMyDisputes(@Req() req) {
    const userId = req.user.userId;
    return this.disputesService.getMyDisputes(userId);
  }

  @Get('admin/disputes')
  @UseGuards(JwtAuthGuard)
  getAllDisputesForAdmin(@Req() req) {
    // Role check is enforced inside the service when resolving; listing can be open to admins or system users
    // For now we just return all disputes; you can add extra guards later if needed.
    return this.disputesService.getAllDisputesForAdmin();
  }

  @Patch('admin/disputes/:id/resolve')
  @UseGuards(JwtAuthGuard)
  resolveDispute(
    @Req() req,
    @Param('id') id: string,
    @Body() dto: ResolveDisputeDto,
  ) {
    const adminId = req.user.userId;
    return this.disputesService.resolveDispute(adminId, id, dto);
  }
}

