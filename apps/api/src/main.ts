import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  // Routes live under /v1 (/v1/customer, /v1/mechanic, /v1/admin); /v1/health for checks.
  app.setGlobalPrefix('v1');
  await app.listen(Number(process.env.PORT ?? 3000));
}

await bootstrap();
