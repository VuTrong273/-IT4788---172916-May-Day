import { Controller, Get, Param, Put, Req } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard.js';
import { SelfAccess } from '../auth/self-access.decorator.js';
import { NotificationsService } from './notifications.service.js';

@Controller('api/v1/notifications')
@SelfAccess()
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get() list(@Req() request: AuthenticatedRequest) {
    return this.notifications.list(request.user);
  }

  @Put('read-all') readAll(@Req() request: AuthenticatedRequest) {
    return this.notifications.markAllRead(request.user);
  }

  @Put(':key/read') read(@Req() request: AuthenticatedRequest, @Param('key') key: string) {
    return this.notifications.markRead(request.user, key);
  }
}
