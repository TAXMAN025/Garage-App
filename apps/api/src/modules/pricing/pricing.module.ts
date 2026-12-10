import { Module } from '@nestjs/common';
import { CLOCK, systemClock } from '../../common/clock.js';
import { AuthModule } from '../auth/auth.module.js';
import { PricingController } from './pricing.controller.js';
import { PricingService } from './pricing.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PricingController],
  providers: [{ provide: CLOCK, useValue: systemClock }, PricingService],
  exports: [PricingService],
})
export class PricingModule {}
