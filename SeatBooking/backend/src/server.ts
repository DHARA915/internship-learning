import http from 'node:http';
import app from './app.js';
import pool from './config/db.js';
import redis from './config/redis.js';
import { env } from './config/env.js';
import { describeError } from './utils/startupErrors.js';
import { createSocketServer } from './realtime/socket.js';
import holdExpiryQueue from './queues/holdExpiry.queue.js';
import { startHoldExpiryWorker } from './workers/holdExpiry.worker.js';

const PORT = env.PORT;

// Fail fast instead of hanging forever when a dependency is unreachable
const withTimeout = <T>(promise: Promise<T>, label: string, ms = 5000): Promise<T> => {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error(`${label} connection timed out after ${ms}ms`), { code: 'ETIMEDOUT' })), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

const startServer = async () => {
  try {
    // PostgreSQL: reachable, and migrations have been run
    try {
      await withTimeout(pool.query('SELECT 1'), 'PostgreSQL');
      const { rows } = await pool.query<{ users: string | null }>("SELECT to_regclass('public.users') AS users");
      if (!rows[0]?.users) throw Object.assign(new Error('Table "users" not found'), { code: '42P01' });
    } catch (e) {
      throw new Error(`PostgreSQL: ${describeError(e)}`);
    }
    console.log('PostgreSQL connected successfully');

    // Redis is optional in development
    if (redis) {
      try {
        const pong = await withTimeout(redis.ping(), 'Redis');
        if (pong !== 'PONG') throw new Error('Redis health check failed');
      } catch (e) {
        throw new Error(`Redis: ${describeError(e)}\n  Or leave REDIS_URL empty in .env to run without Redis.`);
      }
      console.log('Redis connected successfully');
    } else {
      console.log('Redis not configured (REDIS_URL is empty): using in-memory rate limits');
    }

    // one HTTP server for the REST API and Socket.IO (live seat updates)
    const server = http.createServer(app);
    const io = createSocketServer(server);
    const worker = startHoldExpiryWorker();
    console.log(worker ? 'Seat holds: Redis + BullMQ expiry worker' : 'Seat holds: in memory (REDIS_URL is empty)');

    server.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
    server.on('error', (e: NodeJS.ErrnoException) => {
      console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Stop the other server or change PORT in .env.` : describeError(e));
      process.exit(1);
    });

    const shutdown = async () => {
      await io.close(); // also closes the HTTP server
      await worker?.close();
      await holdExpiryQueue.close();
      await pool.end();
      redis?.disconnect();
      process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error('Server startup failed:', error instanceof Error ? error.message : describeError(error));

    await pool.end().catch(() => undefined);
    redis?.disconnect();

    process.exit(1);
  }
};

startServer();
