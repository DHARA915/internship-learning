import app from './app.js';
import pool from './config/db.js';
import redis from './config/redis.js';
import { env } from './config/env.js';

const PORT = env.PORT;

// Fail fast instead of hanging forever when a dependency is unreachable
const withTimeout = <T>(promise: Promise<T>, label: string, ms = 5000): Promise<T> => {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} connection timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

const startServer = async () => {
  try {
    // Check PostgreSQL connection
    await withTimeout(pool.query('SELECT 1'), 'PostgreSQL');
    console.log('PostgreSQL connected successfully');

    // Check Redis connection
    const redisResponse = await withTimeout(redis.ping(), 'Redis');
    if (redisResponse !== 'PONG') throw new Error('Redis health check failed');
    console.log('Redis connected successfully');

    // Start Express server
    const server = app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });

    const shutdown = async () => {
      server.close();
      await pool.end();
      redis.disconnect();
      process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error('Server startup failed:', error instanceof Error ? error.message : error);

    await pool.end().catch(() => undefined);
    redis.disconnect();

    process.exit(1);
  }
};

startServer();
