import redis from '../config/redis.js';

/**
 * Cache of an event's seat availability (built from Postgres + current holds).
 * Invalidated whenever a seat changes status (hold, release, expiry, booking) and when the event changes.
 * Redis when REDIS_URL is set, otherwise process memory.
 */
const key = (eventId: string) => `seats:${eventId}`;
const TTL_SECONDS = 60; // safety net: even a missed invalidation heals itself within a minute

const memory = new Map<string, { json: string; until: number }>();

export const seatCache = {
  async get<T>(eventId: string): Promise<T | null> {
    if (redis) {
      const json = await redis.get(key(eventId));
      return json ? (JSON.parse(json) as T) : null;
    }
    const hit = memory.get(key(eventId));
    return hit && hit.until > Date.now() ? (JSON.parse(hit.json) as T) : null;
  },

  async set(eventId: string, value: unknown): Promise<void> {
    const json = JSON.stringify(value);
    if (redis) await redis.set(key(eventId), json, 'EX', TTL_SECONDS);
    else memory.set(key(eventId), { json, until: Date.now() + TTL_SECONDS * 1000 });
  },

  async invalidate(eventId: string): Promise<void> {
    if (redis) await redis.del(key(eventId));
    else memory.delete(key(eventId));
  },
};

export default seatCache;
