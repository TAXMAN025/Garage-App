import { Controller, Get } from '@nestjs/common';
import { AppService, type HealthStatus } from './app.service.js';
import { Public } from './modules/auth/decorators.js';

@Public()
@Controller('health')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHealth(): HealthStatus {
    return this.appService.getHealth();
  }
}
