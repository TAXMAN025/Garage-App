import { z } from 'zod';

const bool = z
  .enum(['true', 'false'])
  .default('false')
  .transform((v) => v === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  /** Empty = in-memory OTP store (development and tests only). */
  REDIS_URL: z.string().default(''),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  OTP_HASH_SECRET: z.string().min(16),
  /** Accepts OTP 123456 and sends nothing. NEVER true in production (refused at startup). */
  OTP_DEV_MODE: bool,
  /** How long mechanics have to accept an offer before the search widens. */
  OFFER_TTL_SECONDS: z.coerce.number().int().min(1).max(300).default(45),
  /** Keep a job searching this long when nobody is free; 0 = give up as soon as nobody is found. */
  SEARCH_TIMEOUT_MINUTES: z.coerce.number().int().min(0).max(180).default(30),
  /** While nobody is free, look again this often (a mechanic coming online gets the job within it). */
  SEARCH_RESCAN_SECONDS: z.coerce.number().int().min(1).max(60).default(5),
  /** Base URL the apps reach the API at; used in local-storage signed URLs. */
  PUBLIC_API_URL: z.string().default(''),
  /** 'local' = files on disk behind HMAC-signed URLs (dev only); 's3' = S3-compatible private bucket. */
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  STORAGE_LOCAL_DIR: z.string().default('.storage'),
  STORAGE_SIGNING_SECRET: z.string().default(''),
  S3_ENDPOINT: z.string().default(''),
  S3_REGION: z.string().default('ap-south-1'),
  S3_BUCKET: z.string().default(''),
  S3_ACCESS_KEY_ID: z.string().default(''),
  S3_SECRET_ACCESS_KEY: z.string().default(''),
  /** How often a mechanic's live position is copied from Redis GEO to Postgres. */
  LOCATION_PERSIST_SECONDS: z.coerce.number().int().min(1).max(300).default(30),
  /**
   * 'mock' = a mechanic's subscription purchase is recorded as paid at once, with no real money
   * (development; refused in production). 'razorpay' = real checkout confirmed by the webhook.
   */
  SUBSCRIPTION_PAYMENT_MODE: z.enum(['mock', 'razorpay']).default('mock'),
  /** How often subscriptions are swept: expiries, going offline, renewal reminders. */
  SUBSCRIPTION_SWEEP_SECONDS: z.coerce.number().int().min(10).max(3600).default(300),
  /** Firebase service account for FCM HTTP v1. All three empty = pushes are logged, not sent. */
  FCM_PROJECT_ID: z.string().default(''),
  FCM_CLIENT_EMAIL: z.string().default(''),
  /** PEM private key; literal \n sequences are turned into newlines. */
  FCM_PRIVATE_KEY: z.string().default(''),
});

export type Env = z.infer<typeof schema>;

const WEAK = /^change-me/;

/** Parse and check process.env once at startup. Throws with every problem listed. */
export const loadEnv = (source: NodeJS.ProcessEnv = process.env): Env => {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment (see apps/api/.env.example): ${problems}`);
  }
  const env = parsed.data;
  // Empty PUBLIC_API_URL: storage links use the address each request came in on (request-origin.ts).
  if (env.STORAGE_DRIVER === 'local' && env.STORAGE_SIGNING_SECRET.length < 16) {
    throw new Error('STORAGE_SIGNING_SECRET (16+ chars) is required with STORAGE_DRIVER=local');
  }
  if (
    env.STORAGE_DRIVER === 's3' &&
    (!env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY)
  ) {
    throw new Error(
      'S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY are required with STORAGE_DRIVER=s3',
    );
  }
  if (env.NODE_ENV === 'production') {
    if (env.STORAGE_DRIVER !== 's3') throw new Error('STORAGE_DRIVER must be s3 in production');
    if (env.OTP_DEV_MODE) throw new Error('OTP_DEV_MODE must never be true in production');
    if (env.SUBSCRIPTION_PAYMENT_MODE === 'mock')
      throw new Error('SUBSCRIPTION_PAYMENT_MODE=mock must never be used in production');
    if (!env.REDIS_URL) throw new Error('REDIS_URL is required in production');
    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'OTP_HASH_SECRET'] as const) {
      if (env[key].length < 32 || WEAK.test(env[key]))
        throw new Error(`${key} must be a strong secret (32+ chars) in production`);
    }
  }
  return env;
};

/** DI token for the parsed Env. */
export const ENV = Symbol('ENV');
