// Quick connectivity check:  npm run check-db
import pool from './src/config/db.js';
import redis from './src/config/redis.js';

try {
  const { rows } = await pool.query('SELECT current_database() AS db, version() AS version');
  console.log('PostgreSQL OK  ->', rows[0].db);
  console.log('Redis       OK  ->', await redis.ping());
} catch (e) {
  console.error('Connection check failed:', e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await pool.end();
  redis.disconnect();
}
