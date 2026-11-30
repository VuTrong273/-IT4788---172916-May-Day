import { Body, Controller, Delete, Post, Req } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard.js';
import { SelfAccess } from '../auth/self-access.decorator.js';
import { PushService } from './push.service.js';

@Controller('api/v1/push/uas7')
export class PushController {
  constructor(private readonly push: PushService) {}

  @Post()
  @SelfAccess()
  register(@Req() request: AuthenticatedRequest, @Body() body: unknown) {
    return this.push.register(request.user, body);
  }

  @Delete()
  @SelfAccess()
  unregister(@Req() request: AuthenticatedRequest, @Body() body: unknown) {
    return this.push.unregister(request.user, body);
  }
}
