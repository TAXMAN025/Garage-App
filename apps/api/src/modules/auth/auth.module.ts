import { Logger, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Redis } from 'ioredis';
import { CLOCK, type Clock, systemClock } from '../../common/clock.js';
import { ENV, type Env } from '../../config/env.js';
import { AuthController, AdminAuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { NoopOtpSender, OTP_SENDER } from './otp.sender.js';
import { OtpService } from './otp.service.js';
import { MemoryOtpStore, OTP_STORE, RedisOtpStore } from './otp.store.js';
import { PrismaRefreshTokenRepo, REFRESH_TOKEN_REPO } from './refresh-token.repo.js';
import { TokensService } from './tokens.service.js';

@Module({
  controllers: [AuthController, AdminAuthController],
  providers: [
    { provide: CLOCK, useValue: systemClock },
    {
      provide: OTP_STORE,
      inject: [ENV, CLOCK],
      useFactory: (env: Env, clock: Clock) => {
        if (env.REDIS_URL)
          return new RedisOtpStore(new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2 }));
        new Logger('Auth').warn(
          'REDIS_URL not set: using the in-memory OTP store (single process, dev only)',
        );
        return new MemoryOtpStore(clock);
      },
    },
    { provide: OTP_SENDER, useClass: NoopOtpSender },
    { provide: REFRESH_TOKEN_REPO, useClass: PrismaRefreshTokenRepo },
    OtpService,
    TokensService,
    AuthService,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [AuthService, TokensService, OtpService],
})
export class AuthModule {}
