import 'dotenv/config';
import pg from 'pg';

// Return DATE columns as 'YYYY-MM-DD' strings instead of JS Dates (avoids timezone shifts).
pg.types.setTypeParser(1082, (v: string) => v);

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://hrms:hrms@localhost:5432/hrms',
});

export const query = <R extends pg.QueryResultRow = any>(text: string, params?: unknown[]) =>
  pool.query<R>(text, params);

export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export const currentUser = (): string => process.env.CURRENT_USER || 'Admin';

/** Shape of errors thrown by node-postgres. */
export interface PgError extends Error {
  code?: string;
  constraint?: string;
}
