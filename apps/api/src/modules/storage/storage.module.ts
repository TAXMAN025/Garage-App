import { Global, Module } from '@nestjs/common';
import { CLOCK, systemClock } from '../../common/clock.js';
import { ENV, type Env } from '../../config/env.js';
import { LocalStorageController } from './local-storage.controller.js';
import { LocalStorageService, S3StorageService, STORAGE } from './storage.service.js';

@Global()
@Module({
  controllers: [LocalStorageController],
  providers: [
    { provide: CLOCK, useValue: systemClock },
    {
      provide: STORAGE,
      inject: [ENV, CLOCK],
      useFactory: (env: Env, clock: typeof systemClock) =>
        env.STORAGE_DRIVER === 's3'
          ? new S3StorageService(env)
          : new LocalStorageService(env, clock),
    },
  ],
  exports: [STORAGE],
})
export class StorageModule {}
