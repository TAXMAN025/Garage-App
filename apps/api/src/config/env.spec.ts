import { loadEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://x',
  JWT_ACCESS_SECRET: 'a'.repeat(40),
  JWT_REFRESH_SECRET: 'b'.repeat(40),
  OTP_HASH_SECRET: 'c'.repeat(40),
};

describe('loadEnv', () => {
  it('parses a development config', () => {
    expect(loadEnv({ ...base, OTP_DEV_MODE: 'true' }).OTP_DEV_MODE).toBe(true);
  });

  it('refuses OTP_DEV_MODE in production', () => {
    expect(() =>
      loadEnv({ ...base, NODE_ENV: 'production', REDIS_URL: 'redis://r', OTP_DEV_MODE: 'true' }),
    ).toThrow(/OTP_DEV_MODE/);
  });

  it('refuses weak secrets and a missing Redis in production', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production' })).toThrow(/REDIS_URL/);
    expect(() =>
      loadEnv({
        ...base,
        NODE_ENV: 'production',
        REDIS_URL: 'redis://r',
        JWT_ACCESS_SECRET: 'change-me-access-secret-xxxxxxxxxx',
      }),
    ).toThrow(/JWT_ACCESS_SECRET/);
  });
});
