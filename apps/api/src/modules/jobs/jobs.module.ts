import { Module } from '@nestjs/common';
import { CLOCK, systemClock } from '../../common/clock.js';
import { AuthModule } from '../auth/auth.module.js';
import { PricingModule } from '../pricing/pricing.module.js';
import { CustomerJobsController } from './jobs.controller.js';
import { JobEventsService } from './job-events.service.js';
import { JobStateMachine } from './job-state-machine.js';
import { JobsService } from './jobs.service.js';
import { JobLiveService } from './job-live.service.js';
import { MechanicJobsController } from './mechanic-jobs.controller.js';
import { MechanicJobsService } from './mechanic-jobs.service.js';
import { QuotesService } from './quotes.service.js';

@Module({
  imports: [AuthModule, PricingModule],
  controllers: [CustomerJobsController, MechanicJobsController],
  providers: [
    { provide: CLOCK, useValue: systemClock },
    JobEventsService,
    JobStateMachine,
    JobsService,
    JobLiveService,
    MechanicJobsService,
    QuotesService,
  ],
  exports: [JobsService, JobStateMachine, JobEventsService, JobLiveService],
})
export class JobsModule {}
