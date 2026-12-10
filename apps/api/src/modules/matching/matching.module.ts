import { Logger, Module } from '@nestjs/common';
import { CLOCK, systemClock } from '../../common/clock.js';
import { ENV, type Env } from '../../config/env.js';
import { AuthModule } from '../auth/auth.module.js';
import { JobsModule } from '../jobs/jobs.module.js';
import { MatchingService } from './matching.service.js';
import { BullOfferScheduler, InProcessOfferScheduler, OFFER_SCHEDULER } from './offer-scheduler.js';
import { OfferEventsService } from './offer-events.service.js';
import { OffersController } from './offers.controller.js';

@Module({
  imports: [AuthModule, JobsModule],
  controllers: [OffersController],
  providers: [
    { provide: CLOCK, useValue: systemClock },
    {
      provide: OFFER_SCHEDULER,
      inject: [ENV],
      useFactory: (env: Env) => {
        if (env.REDIS_URL) return new BullOfferScheduler(env.REDIS_URL);
        new Logger('Matching').warn(
          'REDIS_URL not set: offer expiry uses in-process timers (single process, dev only)',
        );
        return new InProcessOfferScheduler();
      },
    },
    OfferEventsService,
    MatchingService,
  ],
  exports: [MatchingService, OfferEventsService],
})
export class MatchingModule {}
