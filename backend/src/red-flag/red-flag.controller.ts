import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';
import { RedFlagService } from './red-flag.service.js';

// Bước 0 chạy trước khi đăng nhập nên cả hai route đều công khai.
// @Public() bỏ qua JWT và RBAC, không cần thêm dòng nào vào api_endpoints.
@Controller('api/v1/red-flag')
export class RedFlagController {
  constructor(private readonly service: RedFlagService) {}

  @Get('config')
  @Public()
  config() {
    return this.service.config();
  }

  @Post('evaluate')
  @Public()
  @HttpCode(200)
  evaluate(@Body() body: unknown) {
    return this.service.evaluate(body);
  }
}
