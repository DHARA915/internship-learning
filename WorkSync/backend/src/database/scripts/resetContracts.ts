/* eslint-disable no-console -- a command-line script reports on the console */
import { db } from '../../config/database.js';
import { seed as seedContracts } from '../seeders/28_payroll_contracts.js';
import { seed as seedStructures } from '../seeders/27_payroll_salary_structures.js';

/**
 * `npm run db:reset-contracts`: deletes every contract and writes the demo contracts again (each shaped for a payslip case), then gives them their
 * salary structures. Employees, salary components and structures stay as they are.
 */
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('db:reset-contracts deletes every contract and is not allowed in production');
  const before = await db('employee_contracts').count({ total: '*' }).first();
  await db('employee_contracts').del();
  await seedContracts(db);
  await seedStructures(db);
  const after = await db('employee_contracts').count({ total: '*' }).first();
  console.log(`Removed ${before?.total ?? 0} contracts. Now ${after?.total ?? 0} demo contracts.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => void db.destroy());
