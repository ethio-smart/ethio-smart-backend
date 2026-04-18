import { Body, Controller, Get, Post, Param, Req, UseGuards, Patch } from '@nestjs/common';
import { RequestService } from './request.service';
import { CreateRequestDto } from './dto/create-request.dto';
import { CreateRequestFromServiceDto } from './dto/create-request-from-service.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';

@Controller('requests')
  

export class RequestController {
  constructor(private readonly requestService: RequestService) {}
  @Post()
  @UseGuards(JwtAuthGuard)
  createRequest(@Req() req, @Body() dto: CreateRequestDto) {
    // Use sub from JWT payload if you follow default Passport JWT strategy
    const userId = req.user.userId;
    return this.requestService.createRequest(userId, dto);
  }

  @Post('from-service/:serviceId')
  @UseGuards(JwtAuthGuard)
  createRequestFromService(
    @Req() req,
    @Param('serviceId') serviceId: string,
    @Body() dto: CreateRequestFromServiceDto,
  ) {
    const userId = req.user.userId;
    return this.requestService.createRequestFromService(userId, serviceId, dto);
  }

@Post(':id/invite-taskers/:taskerId')
@UseGuards(JwtAuthGuard)
inviteTasker(
  @Req() req,
  @Param('id') serviceRequestId: string,
  @Param('taskerId') taskerId: string,
) {
  return this.requestService.inviteTaskers(
    req.user.userId,
    serviceRequestId,
    [taskerId], // wrap as array
  );
}

  @Patch(':id/cancel')
   @UseGuards(JwtAuthGuard)
  cancelrequests(
    @Param('id') requestId: string,
    @Req() req,
  ) {

    return this.requestService.cancel(req.user.userId, requestId);
  }


  @Get('/outgoing')
@UseGuards(JwtAuthGuard)
getOutgoingRequests(@Req() req) {
  return this.requestService.getOutgoingRequests(req.user.userId);
}

  @Get('tasker/incoming')
@UseGuards(JwtAuthGuard)
getIncomingRequests(@Req() req) {
  return this.requestService.getIncomingRequests(req.user.userId);
}
//////// accept
@Post('tasker/invitations/:invitationId/accept')
@UseGuards(JwtAuthGuard)
acceptInvitation(
  @Req() req,
  @Param('invitationId') invitationId: string,
) {
  return this.requestService.acceptInvitation(req.user.userId, invitationId);
}


  // TASKER: reject an invitation (request remains available for others)
  @Post('tasker/invitations/:invitationId/reject')
  @UseGuards(JwtAuthGuard)
  rejectInvitation(
    @Req() req,
    @Param('invitationId') invitationId: string,
  ) {
    return this.requestService.rejectInvitation(req.user.taskerId, invitationId);
  }
}
