import { loadEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://x',
  JWT_ACCESS_SECRET: 'a'.repeat(40),
  JWT_REFRESH_SECRET: 'b'.repeat(40),
  OTP_HASH_SECRET: 'c'.repeat(40),
  STORAGE_SIGNING_SECRET: 'd'.repeat(40),
};
const s3 = {
  STORAGE_DRIVER: 's3',
  S3_BUCKET: 'b',
  S3_ACCESS_KEY_ID: 'k',
  S3_SECRET_ACCESS_KEY: 's',
};
const prod = {
  ...base,
  ...s3,
  NODE_ENV: 'production',
  REDIS_URL: 'redis://r',
  SUBSCRIPTION_PAYMENT_MODE: 'razorpay',
};

describe('loadEnv', () => {
  it('parses a development config with local storage', () => {
    const env = loadEnv({ ...base, OTP_DEV_MODE: 'true' });
    expect(env.OTP_DEV_MODE).toBe(true);
    expect(env.STORAGE_DRIVER).toBe('local');
    expect(env.PUBLIC_API_URL).toBe('');
  });

  it('accepts a strong production config', () => {
    expect(loadEnv(prod).NODE_ENV).toBe('production');
  });

  it('refuses OTP_DEV_MODE in production', () => {
    expect(() => loadEnv({ ...prod, OTP_DEV_MODE: 'true' })).toThrow(/OTP_DEV_MODE/);
  });

  it('refuses the mock subscription payment in production and defaults to it in development', () => {
    expect(() => loadEnv({ ...prod, SUBSCRIPTION_PAYMENT_MODE: 'mock' })).toThrow(
      /SUBSCRIPTION_PAYMENT_MODE/,
    );
    expect(loadEnv(base).SUBSCRIPTION_PAYMENT_MODE).toBe('mock');
  });

  it('refuses a missing Redis and weak secrets in production', () => {
    expect(() => loadEnv({ ...prod, REDIS_URL: '' })).toThrow(/REDIS_URL/);
    expect(() =>
      loadEnv({ ...prod, JWT_ACCESS_SECRET: 'change-me-access-secret-xxxxxxxxxx' }),
    ).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('refuses local file storage in production and incomplete S3 config', () => {
    expect(() => loadEnv({ ...prod, STORAGE_DRIVER: 'local' })).toThrow(
      /STORAGE_DRIVER must be s3/,
    );
    expect(() => loadEnv({ ...base, STORAGE_DRIVER: 's3' })).toThrow(/S3_BUCKET/);
    expect(() => loadEnv({ ...base, STORAGE_SIGNING_SECRET: '' })).toThrow(
      /STORAGE_SIGNING_SECRET/,
    );
  });
});
