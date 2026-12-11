/* eslint-disable no-console -- a command-line script reports on the console */
import { db } from '../../config/database.js';
import { seed } from '../seeders/18_leave_demo.js';

/**
 * `npm run db:reset-leave`: clears every leave request and the leave ledger's history and writes the demo leave again (every status, role and rule),
 * so hand-made test entries are gone. Leave types, holidays, restricted periods, balances' assigned days, employees and every other table stay as they are.
 */
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('db:reset-leave deletes every leave request and is not allowed in production');
  const before = await db('leave_requests').count({ total: '*' }).first();
  await db('leave_requests').del();
  await seed(db);
  const [requests, waiting] = await Promise.all([db('leave_requests').count({ total: '*' }).first(), db('leave_requests').where({ status: 'requested' }).count({ total: '*' }).first()]);
  console.log(`Removed ${before?.total ?? 0} leave requests. Now ${requests?.total ?? 0} demo requests (${waiting?.total ?? 0} waiting for a decision).`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => void db.destroy());
