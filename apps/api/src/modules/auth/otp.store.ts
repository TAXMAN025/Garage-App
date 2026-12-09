import type { Redis } from 'ioredis';
import type { Clock } from '../../common/clock.js';

/** A pending OTP. Only the HMAC of the code is kept. */
export interface OtpRecord {
  hash: string;
  role: string;
  attempts: number;
  expiresAt: number;
}

/**
 * Short-lived auth state: pending OTPs, rate-limit counters and resend cooldowns.
 * Redis in deployed environments; an in-memory store for local dev without Redis and for tests.
 */
export interface OtpStore {
  saveOtp(key: string, record: OtpRecord, ttlMs: number): Promise<void>;
  getOtp(key: string): Promise<OtpRecord | null>;
  /** Atomically add one failed attempt; returns the new count. */
  addAttempt(key: string): Promise<number>;
  deleteOtp(key: string): Promise<void>;
  /** Fixed-window counter: increments and returns the count within the window. */
  hit(key: string, windowMs: number): Promise<number>;
  /** Sets a cooldown if none is active. Returns ms left of an existing one, or 0 if it was set. */
  startCooldown(key: string, ms: number): Promise<number>;
}

export const OTP_STORE = Symbol('OTP_STORE');

export class MemoryOtpStore implements OtpStore {
  private readonly otps = new Map<string, OtpRecord>();
  private readonly counters = new Map<string, { count: number; until: number }>();
  private readonly cooldowns = new Map<string, number>();

  constructor(private readonly clock: Clock) {}

  async saveOtp(key: string, record: OtpRecord): Promise<void> {
    this.otps.set(key, { ...record });
  }

  async getOtp(key: string): Promise<OtpRecord | null> {
    const r = this.otps.get(key);
    if (!r) return null;
    if (r.expiresAt <= this.clock.now()) {
      this.otps.delete(key);
      return null;
    }
    return { ...r };
  }

  async addAttempt(key: string): Promise<number> {
    const r = this.otps.get(key);
    if (!r) return Number.POSITIVE_INFINITY;
    r.attempts += 1;
    return r.attempts;
  }

  async deleteOtp(key: string): Promise<void> {
    this.otps.delete(key);
  }

  async hit(key: string, windowMs: number): Promise<number> {
    const now = this.clock.now();
    const c = this.counters.get(key);
    if (!c || c.until <= now) {
      this.counters.set(key, { count: 1, until: now + windowMs });
      return 1;
    }
    c.count += 1;
    return c.count;
  }

  async startCooldown(key: string, ms: number): Promise<number> {
    const now = this.clock.now();
    const until = this.cooldowns.get(key);
    if (until && until > now) return until - now;
    this.cooldowns.set(key, now + ms);
    return 0;
  }
}

export class RedisOtpStore implements OtpStore {
  constructor(private readonly redis: Redis) {}

  async saveOtp(key: string, record: OtpRecord, ttlMs: number): Promise<void> {
    await this.redis
      .multi()
      .del(key)
      .hset(key, {
        hash: record.hash,
        role: record.role,
        attempts: String(record.attempts),
        expiresAt: String(record.expiresAt),
      })
      .pexpire(key, ttlMs)
      .exec();
  }

  async getOtp(key: string): Promise<OtpRecord | null> {
    const h = await this.redis.hgetall(key);
    if (!h.hash || !h.role || !h.expiresAt) return null;
    return {
      hash: h.hash,
      role: h.role,
      attempts: Number(h.attempts ?? 0),
      expiresAt: Number(h.expiresAt),
    };
  }

  async addAttempt(key: string): Promise<number> {
    // HINCRBY on a missing key would create it without a TTL, so only increment an existing OTP.
    const result = await this.redis.eval(
      "if redis.call('EXISTS', KEYS[1]) == 1 then return redis.call('HINCRBY', KEYS[1], 'attempts', 1) else return -1 end",
      1,
      key,
    );
    const n = Number(result);
    return n < 0 ? Number.POSITIVE_INFINITY : n;
  }

  async deleteOtp(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async hit(key: string, windowMs: number): Promise<number> {
    const [[, count]] = (await this.redis
      .multi()
      .incr(key)
      .pexpire(key, windowMs, 'NX')
      .exec()) as [[Error | null, number], [Error | null, number]];
    return count;
  }

  async startCooldown(key: string, ms: number): Promise<number> {
    const set = await this.redis.set(key, '1', 'PX', ms, 'NX');
    if (set === 'OK') return 0;
    return Math.max(1, await this.redis.pttl(key));
  }
}
