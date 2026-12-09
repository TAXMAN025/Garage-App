import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { loadEnv } from './config/env.js';

async function bootstrap(): Promise<void> {
  const env = loadEnv(); // fail fast on bad config (e.g. OTP_DEV_MODE in production)
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Behind one proxy (load balancer) in deployed environments, so req.ip is the client for rate limits.
  app.set('trust proxy', 1);
  // Routes live under /v1 (/v1/customer, /v1/mechanic, /v1/admin); /v1/health for checks.
  app.setGlobalPrefix('v1');
  app.enableShutdownHooks();
  await app.listen(env.PORT);
}

await bootstrap();
