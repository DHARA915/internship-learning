/* eslint-disable no-console -- a command-line script reports on the console */
import { db } from '../../config/database.js';
import { seed } from '../seeders/28_payslip_demo.js';

/**
 * `npm run db:reset-payslips`: deletes every payslip and writes the demo payslips of the last finished month again (Draft, Confirmed and Paid),
 * so hand-made test payslips are gone. Contracts, attendance, leave and settings stay as they are.
 */
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('db:reset-payslips deletes every payslip and is not allowed in production');
  const before = await db('payslips').count({ total: '*' }).first();
  await db('payslips').del();
  await seed(db);
  const rows = await db('payslips').select('status').count({ total: '*' }).groupBy('status') as unknown as { status: string; total: string }[];
  console.log(`Removed ${before?.total ?? 0} payslips. Now: ${rows.map((row) => `${row.total} ${row.status}`).join(', ') || 'none'}.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => void db.destroy());
