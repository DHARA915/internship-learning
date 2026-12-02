import knex from 'knex';
import { env } from './env.js';

/** Shared Knex instance (connection pool). Repositories import this. */
export const db = knex({
  client: 'pg',
  connection: env.DATABASE_URL,
  pool: { min: 0, max: 10 },
});
