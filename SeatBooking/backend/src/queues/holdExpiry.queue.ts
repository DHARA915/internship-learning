import { Queue } from 'bullmq';
import redis from '../config/redis.js';

/** One delayed job per hold; it runs when the hold's time is up. */
export interface HoldExpiryJob { eventId: string; seatId: string; userId: string; expiresAt: number }

export const HOLD_EXPIRY_QUEUE = 'hold-expiry';

/** Stable job id, so a released hold can cancel exactly its own job. (BullMQ does not allow ":" in custom ids.) */
export const holdJobId = (j: HoldExpiryJob) => `hold_${j.eventId}_${j.seatId}_${j.userId}_${j.expiresAt}`;

type Handler = (job: HoldExpiryJob) => Promise<void>;

/**
 * Schedules hold expiry.
 *  - with Redis: BullMQ delayed jobs (survive restarts, shared by all servers; processed by workers/holdExpiry.worker.ts)
 *  - without Redis: setTimeout in this process (development only)
 */
const queue = redis ? new Queue<HoldExpiryJob>(HOLD_EXPIRY_QUEUE, { connection: redis }) : null;
const timers = new Map<string, NodeJS.Timeout>();
let memoryHandler: Handler | null = null;

export const holdExpiryQueue = {
  usesBullMQ: queue !== null,

  async schedule(job: HoldExpiryJob): Promise<void> {
    const delay = Math.max(0, job.expiresAt - Date.now());
    const id = holdJobId(job);
    if (queue) {
      await queue.add('expire', job, { jobId: id, delay, removeOnComplete: true, removeOnFail: 100, attempts: 3, backoff: { type: 'exponential', delay: 1000 } });
      return;
    }
    if (timers.has(id)) return;
    timers.set(id, setTimeout(() => {
      timers.delete(id);
      void memoryHandler?.(job);
    }, delay));
  },

  async cancel(job: HoldExpiryJob): Promise<void> {
    const id = holdJobId(job);
    if (queue) {
      await queue.remove(id).catch(() => undefined); // already running or gone: the handler is idempotent
      return;
    }
    clearTimeout(timers.get(id));
    timers.delete(id);
  },

  /** Without Redis the handler runs in this process (with Redis, the BullMQ worker calls it). */
  setMemoryHandler(fn: Handler) {
    memoryHandler = fn;
  },

  async close(): Promise<void> {
    for (const t of timers.values()) clearTimeout(t);
    timers.clear();
    await queue?.close();
  },
};

export default holdExpiryQueue;
