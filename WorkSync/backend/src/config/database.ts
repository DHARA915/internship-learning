import knex from 'knex';
import pg from 'pg';
import { env } from './env.js';

// Return DATE columns as 'YYYY-MM-DD' strings (no timezone shifts).
pg.types.setTypeParser(1082, (value: string) => value);

/** Shared Knex instance (connection pool). Repositories import this. */
export const db = knex({
  client: 'pg',
  connection: env.DATABASE_URL,
  pool: { min: 0, max: 10 },
});
