import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Prisma CLI config. Migrations use the direct (unpooled) Neon URL; the app connects through the
// pooled DATABASE_URL at runtime (src/database/prisma.service.ts, pg driver adapter).
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Optional so `prisma generate` (postinstall, CI) works without a database configured.
    url: process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL ?? '',
  },
});
