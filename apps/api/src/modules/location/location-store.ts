import type { Redis } from 'ioredis';
import type { LngLat } from '../../database/geo.js';

/**
 * Live mechanic positions, updated every few seconds while online (CLAUDE.md: Redis GEO every
 * 3–5 s, Postgres every ~30 s). Postgres stays the source for matching; this is the hot copy.
 */
export interface LocationStore {
  set(mechanicId: string, p: LngLat, at: number): Promise<void>;
  get(mechanicId: string): Promise<{ p: LngLat; at: number } | null>;
  remove(mechanicId: string): Promise<void>;
}

export const LOCATION_STORE = Symbol('LOCATION_STORE');
export const GEO_KEY = 'mechanics:geo';
export const SEEN_KEY = 'mechanics:seen';

export class RedisLocationStore implements LocationStore {
  constructor(private readonly redis: Redis) {}

  async set(mechanicId: string, p: LngLat, at: number): Promise<void> {
    await this.redis
      .multi()
      .geoadd(GEO_KEY, p.lng, p.lat, mechanicId)
      .hset(SEEN_KEY, mechanicId, String(at))
      .exec();
  }

  async get(mechanicId: string): Promise<{ p: LngLat; at: number } | null> {
    const [pos, at] = await Promise.all([
      this.redis.geopos(GEO_KEY, mechanicId),
      this.redis.hget(SEEN_KEY, mechanicId),
    ]);
    const xy = pos[0];
    if (!xy || !at) return null;
    return { p: { lng: Number(xy[0]), lat: Number(xy[1]) }, at: Number(at) };
  }

  async remove(mechanicId: string): Promise<void> {
    await this.redis.multi().zrem(GEO_KEY, mechanicId).hdel(SEEN_KEY, mechanicId).exec();
  }

  async close(): Promise<void> {
    await this.redis.quit();
  }
}

/** Single-process stand-in when REDIS_URL is empty (development and tests). */
export class MemoryLocationStore implements LocationStore {
  private readonly m = new Map<string, { p: LngLat; at: number }>();

  set(mechanicId: string, p: LngLat, at: number): Promise<void> {
    this.m.set(mechanicId, { p, at });
    return Promise.resolve();
  }

  get(mechanicId: string): Promise<{ p: LngLat; at: number } | null> {
    return Promise.resolve(this.m.get(mechanicId) ?? null);
  }

  remove(mechanicId: string): Promise<void> {
    this.m.delete(mechanicId);
    return Promise.resolve();
  }
}
