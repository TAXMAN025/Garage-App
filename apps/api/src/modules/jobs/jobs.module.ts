import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PricingModule } from '../pricing/pricing.module.js';
import { CustomerJobsController } from './jobs.controller.js';
import { JobsService } from './jobs.service.js';

@Module({
  imports: [AuthModule, PricingModule],
  controllers: [CustomerJobsController],
  providers: [JobsService],
  exports: [JobsService],
})
export class JobsModule {}
