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
  if (env.NODE_ENV === 'production') {
    if (env.OTP_DEV_MODE) throw new Error('OTP_DEV_MODE must never be true in production');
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
