/* eslint-disable no-console -- a command-line script reports on the console */
import { db } from '../../config/database.js';
import { seed } from '../seeders/16_attendance.js';

/**
 * `npm run db:reset-attendance`: clears every attendance record (days, check-ins / check-outs and attendance requests) and fills the
 * demo days again, so hand-made test entries are gone and the list shows clean demo data: on time, late, left early, short, stayed late
 * (overtime requests waiting for approval) and Pending days waiting for a manager. Employees, shifts, roles and every other table stay as they are.
 */
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('db:reset-attendance deletes every attendance record and is not allowed in production');
  const before = await db('attendances').count({ total: '*' }).first();
  await db.raw('truncate table attendance_requests, attendance_activities, attendances restart identity');
  await seed(db);
  const [days, requests] = await Promise.all([db('attendances').count({ total: '*' }).first(), db('attendance_requests').count({ total: '*' }).first()]);
  console.log(`Removed ${before?.total ?? 0} attendance days. Now ${days?.total ?? 0} demo days and ${requests?.total ?? 0} requests.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => void db.destroy());
