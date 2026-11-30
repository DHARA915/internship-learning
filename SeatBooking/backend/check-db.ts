// Quick connectivity check:  npm run check-db
import pool from './src/config/db.js';
import redis from './src/config/redis.js';
import { describeError } from './src/utils/startupErrors.js';

try {
  const { rows } = await pool.query('SELECT current_database() AS db, version() AS version');
  console.log('PostgreSQL OK  ->', rows[0].db);
  console.log('Redis       OK  ->', redis ? await redis.ping() : 'not configured (REDIS_URL empty, using in-memory rate limits)');
} catch (e) {
  console.error('Connection check failed:', describeError(e));
  process.exitCode = 1;
} finally {
  await pool.end();
  redis?.disconnect();
}
