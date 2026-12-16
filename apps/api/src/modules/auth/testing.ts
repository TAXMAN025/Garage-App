import type { Clock } from '../../common/clock.js';
import type { Env } from '../../config/env.js';
import type { NewRefreshToken, RefreshTokenRepo, RefreshTokenRow } from './refresh-token.repo.js';

/** Test helpers for the auth unit tests. */
export class FakeClock implements Clock {
  constructor(private t = Date.UTC(2026, 11, 10, 10, 0, 0)) {}
  now(): number {
    return this.t;
  }
  advance(ms: number): void {
    this.t += ms;
  }
}

export const testEnv = (overrides: Partial<Env> = {}): Env => ({
  NODE_ENV: 'test',
  PORT: 3000,
  DATABASE_URL: 'postgresql://unused',
  REDIS_URL: '',
  JWT_ACCESS_SECRET: 'test-access-secret-0123456789',
  JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789',
  OTP_HASH_SECRET: 'test-otp-secret-0123456789',
  OTP_DEV_MODE: false,
  OFFER_TTL_SECONDS: 45,
  SEARCH_TIMEOUT_MINUTES: 0,
  SEARCH_RESCAN_SECONDS: 5,
  LOCATION_PERSIST_SECONDS: 30,
  SUBSCRIPTION_PAYMENT_MODE: 'mock',
  SUBSCRIPTION_SWEEP_SECONDS: 300,
  FCM_PROJECT_ID: '',
  FCM_CLIENT_EMAIL: '',
  FCM_PRIVATE_KEY: '',
  PUBLIC_API_URL: 'http://localhost:3000',
  STORAGE_DRIVER: 'local',
  STORAGE_LOCAL_DIR: '.storage-test',
  STORAGE_SIGNING_SECRET: 'test-storage-secret-0123456789',
  S3_ENDPOINT: '',
  S3_REGION: 'ap-south-1',
  S3_BUCKET: '',
  S3_ACCESS_KEY_ID: '',
  S3_SECRET_ACCESS_KEY: '',
  ...overrides,
});

export class MemoryRefreshTokenRepo implements RefreshTokenRepo {
  readonly rows = new Map<string, RefreshTokenRow>();
  private seq = 0;

  async create(t: NewRefreshToken): Promise<string> {
    const id = `rt-${++this.seq}`;
    this.rows.set(id, { id, ...t, revokedAt: null });
    return id;
  }
  async findByHash(tokenHash: string): Promise<RefreshTokenRow | null> {
    return [...this.rows.values()].find((r) => r.tokenHash === tokenHash) ?? null;
  }
  async revokeIfActive(id: string, at: Date): Promise<boolean> {
    const r = this.rows.get(id);
    if (!r || r.revokedAt) return false;
    r.revokedAt = at;
    return true;
  }
  async revokeFamily(familyId: string, at: Date): Promise<void> {
    for (const r of this.rows.values())
      if (r.familyId === familyId && !r.revokedAt) r.revokedAt = at;
  }
}
