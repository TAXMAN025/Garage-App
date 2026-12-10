import { Logger, Module } from '@nestjs/common';
import { Redis } from 'ioredis';
import { CLOCK, systemClock } from '../../common/clock.js';
import { ENV, type Env } from '../../config/env.js';
import { AuthModule } from '../auth/auth.module.js';
import { JobsModule } from '../jobs/jobs.module.js';
import { MatchingModule } from '../matching/matching.module.js';
import { AvailabilityController, DevicesController } from './availability.controller.js';
import { AvailabilityService } from './availability.service.js';
import { LOCATION_STORE, MemoryLocationStore, RedisLocationStore } from './location-store.js';
import { FcmPushSender, LogPushSender, PUSH_SENDER } from './push-sender.js';
import { PushService } from './push.service.js';
import { RealtimeGateway } from './realtime.gateway.js';

/** Mechanic availability, live location, the Socket.io gateway and push notifications. */
@Module({
  imports: [AuthModule, JobsModule, MatchingModule],
  controllers: [AvailabilityController, DevicesController],
  providers: [
    { provide: CLOCK, useValue: systemClock },
    {
      provide: LOCATION_STORE,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.REDIS_URL
          ? new RedisLocationStore(new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2 }))
          : new MemoryLocationStore(),
    },
    {
      provide: PUSH_SENDER,
      inject: [ENV],
      useFactory: (env: Env) => {
        if (env.FCM_PROJECT_ID && env.FCM_CLIENT_EMAIL && env.FCM_PRIVATE_KEY)
          return new FcmPushSender({
            projectId: env.FCM_PROJECT_ID,
            clientEmail: env.FCM_CLIENT_EMAIL,
            privateKey: env.FCM_PRIVATE_KEY,
          });
        new Logger('Push').warn('FCM not configured: offer pushes are logged, not sent');
        return new LogPushSender();
      },
    },
    AvailabilityService,
    PushService,
    RealtimeGateway,
  ],
  exports: [AvailabilityService, PushService],
})
export class DispatchModule {}
