import { Global, Module } from '@nestjs/common';
import { Redis } from 'ioredis';
import { ENV, type Env } from '../../config/env.js';
import { LOCATION_STORE, MemoryLocationStore, RedisLocationStore } from './location-store.js';

/** Live mechanic positions (Redis GEO, or memory in dev), shared by dispatch and job tracking. */
@Global()
@Module({
  providers: [
    {
      provide: LOCATION_STORE,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.REDIS_URL
          ? new RedisLocationStore(new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2 }))
          : new MemoryLocationStore(),
    },
  ],
  exports: [LOCATION_STORE],
})
export class LocationModule {}
