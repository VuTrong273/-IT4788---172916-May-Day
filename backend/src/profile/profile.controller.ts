import { Body, Controller, Delete, Get, Post, Put, Req, Res, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard.js';
import { SelfAccess } from '../auth/self-access.decorator.js';
import type { UploadedImage } from '../patient-care/image-validation.js';
import { ProfileService } from './profile.service.js';
import { ProfileAvatarService } from './profile-avatar.service.js';

@Controller('api/v1/profile')
export class ProfileController {
  constructor(private readonly profiles: ProfileService, private readonly avatars: ProfileAvatarService) {}

  @SelfAccess()
  @Get('avatar')
  async getAvatar(@Req() request: AuthenticatedRequest, @Res({ passthrough: true }) response: Response) {
    const avatar = await this.avatars.read(request.user.userId);
    response.set({ 'Content-Type': avatar.type, 'Cache-Control': 'private, max-age=60', 'X-Content-Type-Options': 'nosniff' });
    return new StreamableFile(avatar.stream);
  }

  @SelfAccess()
  @Post('avatar')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024, files: 1 } }))
  uploadAvatar(@Req() request: AuthenticatedRequest, @UploadedFile() file?: UploadedImage) {
    return this.avatars.upload(request.user.userId, file);
  }

  @SelfAccess()
  @Delete('avatar')
  deleteAvatar(@Req() request: AuthenticatedRequest) {
    return this.avatars.remove(request.user.userId);
  }

  @Get()
  getProfile(@Req() request: AuthenticatedRequest) {
    return this.profiles.getProfile(request.user.userId);
  }

  @Put()
  updateProfile(@Req() request: AuthenticatedRequest, @Body() body: unknown) {
    return this.profiles.updateProfile(request.user.userId, body);
  }
}
