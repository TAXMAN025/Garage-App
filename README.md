# Garage

On-demand roadside assistance for Surat. pnpm + Turborepo monorepo. Rules for contributors and agents are in [CLAUDE.md](CLAUDE.md); design docs are in [docs/](docs/).

| Path                       | What                                                   |
| -------------------------- | ------------------------------------------------------ |
| `apps/mobile`              | React Native CLI app (no Expo), one app for both roles |
| `apps/api`                 | NestJS API (`/v1/...`, health at `/v1/health`)         |
| `apps/admin`               | Next.js App Router + Tailwind admin panel (port 3001)  |
| `packages/shared-types`    | Enums (JobStatus, VehicleType, ...) and DTO types      |
| `packages/api-client`      | Typed fetch client and socket event names              |
| `packages/validation`      | zod schemas                                            |
| `packages/ui-tokens`       | Design tokens                                          |
| `packages/config`          | Shared ESLint (flat), Prettier and tsconfig presets    |
| `infra/docker-compose.yml` | Postgres 16 + PostGIS, Redis, MinIO                    |

## Setup

Node >= 22.11, pnpm 10, JDK 17+ and the Android SDK (`ANDROID_HOME`) for the mobile app.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/admin/.env.example apps/admin/.env.local
pnpm infra:up            # needs Docker
pnpm dev:api             # :3000
pnpm dev:admin           # :3001
pnpm --filter mobile start
pnpm --filter mobile android
```

Checks: `pnpm lint && pnpm typecheck && pnpm test`.

## Monorepo notes

- `.npmrc` sets `node-linker=hoisted`, so every package is in the root `node_modules`. The Android Gradle files point there (`../../../node_modules`).
- Workspace packages build to `dist/` (CommonJS + `.d.ts`) for the API and admin. Metro reads their TypeScript source through the `react-native` export condition, so mobile needs no build step.
- The API is ESM and is tested with Vitest, because NestJS 12 ships ESM-only and Jest can't load it.
