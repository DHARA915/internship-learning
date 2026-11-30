// Creates the database named in DATABASE_URL if it does not exist yet.  npm run db:create
import pg from 'pg';
import { env } from '../src/config/env.js';
import { describeError } from '../src/utils/startupErrors.js';

const target = new URL(env.DATABASE_URL);
const dbName = decodeURIComponent(target.pathname.slice(1));
if (!dbName) {
  console.error('DATABASE_URL has no database name (…/eventBooking at the end).');
  process.exit(1);
}

// connect to the default "postgres" database to be allowed to create another one
const admin = new URL(env.DATABASE_URL);
admin.pathname = '/postgres';
const client = new pg.Client({ connectionString: admin.toString() });

try {
  await client.connect();
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (rowCount) {
    console.log(`Database "${dbName}" already exists`);
  } else {
    await client.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`);
    console.log(`Database "${dbName}" created`);
  }
} catch (e) {
  console.error('Could not create the database:', describeError(e));
  process.exitCode = 1;
} finally {
  await client.end().catch(() => undefined);
}
