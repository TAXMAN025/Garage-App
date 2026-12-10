import { Module } from '@nestjs/common';
import { CLOCK, systemClock } from '../../common/clock.js';
import { AuthModule } from '../auth/auth.module.js';
import { PricingModule } from '../pricing/pricing.module.js';
import { CustomerJobsController } from './jobs.controller.js';
import { JobEventsService } from './job-events.service.js';
import { JobStateMachine } from './job-state-machine.js';
import { JobsService } from './jobs.service.js';

@Module({
  imports: [AuthModule, PricingModule],
  controllers: [CustomerJobsController],
  providers: [
    { provide: CLOCK, useValue: systemClock },
    JobEventsService,
    JobStateMachine,
    JobsService,
  ],
  exports: [JobsService, JobStateMachine, JobEventsService],
})
export class JobsModule {}
