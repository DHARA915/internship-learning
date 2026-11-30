import { Worker } from 'bullmq';
import redis from '../config/redis.js';
import logger from '../config/logger.js';
import { HOLD_EXPIRY_QUEUE, type HoldExpiryJob } from '../queues/holdExpiry.queue.js';
import seatService from '../services/seat.service.js';

/**
 * Processes delayed hold-expiry jobs: releases the seat (if still held by that hold) and broadcasts
 * "expired". Started by server.ts. Without Redis there is no worker: timers in holdExpiry.queue.ts do it.
 */
export function startHoldExpiryWorker(): Worker<HoldExpiryJob> | null {
  if (!redis) return null;
  // a blocking worker needs its own connection
  const worker = new Worker<HoldExpiryJob>(HOLD_EXPIRY_QUEUE, (job) => seatService.onHoldExpired(job.data), {
    connection: redis.duplicate({ maxRetriesPerRequest: null }),
    concurrency: 10,
  });
  worker.on('failed', (job, err) => logger.error({ err, job: job?.data }, 'Hold expiry job failed'));
  return worker;
}

export default startHoldExpiryWorker;
