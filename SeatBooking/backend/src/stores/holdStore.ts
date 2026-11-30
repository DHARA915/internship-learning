import type { Redis } from 'ioredis';
import redis from '../config/redis.js';

/**
 * Seat holds: "this seat is reserved for this user until <time>".
 *
 * Rules (both implementations follow them exactly):
 *  - a free seat can be held by one user only (Redis: SET NX inside a Lua script = atomic)
 *  - holding a seat you already hold is a no-op
 *  - a user holds at most `maxSeats` seats per event
 *  - all of a user's holds for one event share ONE expiry: the first seat starts a 5-minute timer,
 *    later seats join it (one countdown in the UI, one moment when everything is released)
 *
 * Redis keys:
 *   hold:{eventId}:{seatId}    = "<userId>|<expiresAtMs>"  with PX ttl
 *   holds:{eventId}:{userId}   = SET of seatIds            with the same PX ttl
 */

export interface Hold { seatId: string; userId: string; expiresAt: number }
export type HoldResult =
  | { ok: true; expiresAt: number; created: boolean }
  | { ok: false; reason: 'taken' | 'limit' };

export interface HoldStore {
  readonly kind: 'redis' | 'memory';
  hold(eventId: string, seatId: string, userId: string, ttlMs: number, maxSeats: number): Promise<HoldResult>;
  /** Releases the user's own hold. Returns its expiresAt, or null when the user did not hold it. */
  release(eventId: string, seatId: string, userId: string): Promise<number | null>;
  /** Called when a hold's time is up. True when that exact hold was still active (the seat is now free). */
  expire(eventId: string, seatId: string, userId: string, expiresAt: number): Promise<boolean>;
  /** Current holder of each seat that is held. */
  getMany(eventId: string, seatIds: string[]): Promise<Map<string, Omit<Hold, 'seatId'>>>;
  /** The user's active holds for an event. */
  ofUser(eventId: string, userId: string): Promise<Hold[]>;
}

const seatKey = (eventId: string, seatId: string) => `hold:${eventId}:${seatId}`;
const userKey = (eventId: string, userId: string) => `holds:${eventId}:${userId}`;
const encode = (userId: string, expiresAt: number) => `${userId}|${expiresAt}`;
const decode = (value: string) => {
  const i = value.lastIndexOf('|');
  return { userId: value.slice(0, i), expiresAt: Number(value.slice(i + 1)) };
};

/* ------------------------------------------------------------------ Redis */

// KEYS[1] seat key, KEYS[2] user's set | ARGV[1] userId, ARGV[2] ttl ms, ARGV[3] max seats, ARGV[4] seatId
// returns { status, value }: status 1 = already mine, 2 = created, 0 = refused (value = 'taken' | 'limit')
const HOLD_LUA = `
local cur = redis.call('GET', KEYS[1])
if cur then
  if string.sub(cur, 1, #ARGV[1] + 1) == ARGV[1] .. '|' then return {1, cur} end
  return {0, 'taken'}
end
local count = redis.call('SCARD', KEYS[2])
if count >= tonumber(ARGV[3]) then return {0, 'limit'} end
local ttl = tonumber(ARGV[2])
if count > 0 then
  local left = redis.call('PTTL', KEYS[2])
  if left > 0 then ttl = left end
end
local t = redis.call('TIME')
local expiresAt = tonumber(t[1]) * 1000 + math.floor(tonumber(t[2]) / 1000) + ttl
local value = ARGV[1] .. '|' .. string.format('%.0f', expiresAt)
redis.call('SET', KEYS[1], value, 'PX', ttl)
redis.call('SADD', KEYS[2], ARGV[4])
redis.call('PEXPIRE', KEYS[2], ttl)
return {2, value}`;

// KEYS[1] seat key, KEYS[2] user's set | ARGV[1] userId, ARGV[2] seatId -> value of the released hold or false
const RELEASE_LUA = `
local cur = redis.call('GET', KEYS[1])
if cur and string.sub(cur, 1, #ARGV[1] + 1) == ARGV[1] .. '|' then
  redis.call('DEL', KEYS[1])
  redis.call('SREM', KEYS[2], ARGV[2])
  return cur
end
return false`;

// KEYS[1] seat key, KEYS[2] user's set | ARGV[1] exact value of the expiring hold, ARGV[2] seatId -> 1 / 0
const EXPIRE_LUA = `
local cur = redis.call('GET', KEYS[1])
if cur == ARGV[1] then
  redis.call('DEL', KEYS[1])
  redis.call('SREM', KEYS[2], ARGV[2])
  return 1
end
if not cur then
  redis.call('SREM', KEYS[2], ARGV[2])
  return 1
end
return 0`;

export function redisHoldStore(client: Redis): HoldStore {
  return {
    kind: 'redis',

    async hold(eventId, seatId, userId, ttlMs, maxSeats) {
      const [status, value] = (await client.eval(
        HOLD_LUA, 2, seatKey(eventId, seatId), userKey(eventId, userId), userId, ttlMs, maxSeats, seatId,
      )) as [number, string];
      if (status === 0) return { ok: false, reason: value as 'taken' | 'limit' };
      return { ok: true, expiresAt: decode(value).expiresAt, created: status === 2 };
    },

    async release(eventId, seatId, userId) {
      const value = (await client.eval(RELEASE_LUA, 2, seatKey(eventId, seatId), userKey(eventId, userId), userId, seatId)) as string | null;
      return value ? decode(value).expiresAt : null;
    },

    async expire(eventId, seatId, userId, expiresAt) {
      const done = await client.eval(EXPIRE_LUA, 2, seatKey(eventId, seatId), userKey(eventId, userId), encode(userId, expiresAt), seatId);
      return done === 1;
    },

    async getMany(eventId, seatIds) {
      const out = new Map<string, Omit<Hold, 'seatId'>>();
      if (seatIds.length === 0) return out;
      const values = await client.mget(seatIds.map((id) => seatKey(eventId, id)));
      values.forEach((v, i) => { if (v) out.set(seatIds[i]!, decode(v)); });
      return out;
    },

    async ofUser(eventId, userId) {
      const seatIds = await client.smembers(userKey(eventId, userId));
      const held = await this.getMany(eventId, seatIds);
      return [...held].filter(([, h]) => h.userId === userId).map(([seatId, h]) => ({ seatId, ...h }));
    },
  };
}

/* ------------------------------------------------------------------ memory (no Redis) */

/** Same rules in process memory. Fine for one server in development; not shared between servers. */
export function memoryHoldStore(): HoldStore {
  const seats = new Map<string, { userId: string; expiresAt: number }>();
  const users = new Map<string, { seatIds: Set<string>; expiresAt: number }>();
  const alive = <T extends { expiresAt: number }>(v: T | undefined) => (v && v.expiresAt > Date.now() ? v : undefined);

  return {
    kind: 'memory',

    async hold(eventId, seatId, userId, ttlMs, maxSeats) {
      const cur = alive(seats.get(seatKey(eventId, seatId)));
      if (cur) return cur.userId === userId ? { ok: true, expiresAt: cur.expiresAt, created: false } : { ok: false, reason: 'taken' };
      const uk = userKey(eventId, userId);
      const mine = alive(users.get(uk));
      // drop seats whose hold is gone (released / taken over) from the count
      const active = mine ? [...mine.seatIds].filter((id) => alive(seats.get(seatKey(eventId, id)))?.userId === userId) : [];
      if (active.length >= maxSeats) return { ok: false, reason: 'limit' };
      const expiresAt = mine && active.length > 0 ? mine.expiresAt : Date.now() + ttlMs;
      seats.set(seatKey(eventId, seatId), { userId, expiresAt });
      users.set(uk, { seatIds: new Set([...active, seatId]), expiresAt });
      return { ok: true, expiresAt, created: true };
    },

    async release(eventId, seatId, userId) {
      const cur = alive(seats.get(seatKey(eventId, seatId)));
      if (!cur || cur.userId !== userId) return null;
      seats.delete(seatKey(eventId, seatId));
      users.get(userKey(eventId, userId))?.seatIds.delete(seatId);
      return cur.expiresAt;
    },

    async expire(eventId, seatId, userId, expiresAt) {
      const cur = seats.get(seatKey(eventId, seatId));
      if (cur && cur.expiresAt > Date.now() && !(cur.userId === userId && cur.expiresAt === expiresAt)) return false;
      if (cur && cur.userId === userId && cur.expiresAt === expiresAt) seats.delete(seatKey(eventId, seatId));
      users.get(userKey(eventId, userId))?.seatIds.delete(seatId);
      return !cur || cur.userId === userId;
    },

    async getMany(eventId, seatIds) {
      const out = new Map<string, Omit<Hold, 'seatId'>>();
      for (const id of seatIds) {
        const h = alive(seats.get(seatKey(eventId, id)));
        if (h) out.set(id, { ...h });
      }
      return out;
    },

    async ofUser(eventId, userId) {
      const mine = alive(users.get(userKey(eventId, userId)));
      if (!mine) return [];
      const held = await this.getMany(eventId, [...mine.seatIds]);
      return [...held].filter(([, h]) => h.userId === userId).map(([seatId, h]) => ({ seatId, ...h }));
    },
  };
}

/** Redis when REDIS_URL is set, otherwise in memory. */
export const holdStore: HoldStore = redis ? redisHoldStore(redis) : memoryHoldStore();
export default holdStore;
