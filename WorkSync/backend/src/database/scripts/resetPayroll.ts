/* eslint-disable no-console -- a command-line script reports on the console */
import { db } from '../../config/database.js';
import { seed as seedComponents } from '../seeders/26_payroll_configuration.js';
import { seed as seedStructures } from '../seeders/27_payroll_salary_structures.js';
import { seed as seedContracts } from '../seeders/28_payroll_contracts.js';
import { seed as seedValidation, VALIDATION_LEAVE_NOTE, VALIDATION_NOTE, VALIDATION_CASES, caseOfNote } from '../seeders/29_payslip_validation_demo.js';
import { seed as seedPayslips } from '../seeders/30_payslip_demo.js';
import { calculatePayslip } from '../../services/payroll/payroll.payslip.calculator.js';

/**
 * `npm run db:reset-payroll`: removes every payslip, contract, salary structure and salary component, then writes the demo payroll again in order
 * (components → structures → contracts → validation attendance and overtime → payslips) and prints a table that compares what each payslip should
 * contain (from the days written for it) with what the payslip calculation produced.
 */
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('db:reset-payroll deletes payroll data and is not allowed in production');
  await db('payslips').del();
  await db('employee_contracts').del();
  await db('salary_structure_components').del();
  await db('salary_structures').del();
  await db('salary_components').del();
  await seedComponents(db);
  await seedStructures(db);
  await seedContracts(db);
  await db('attendance_activities').whereIn('attendance_id', db('attendances').where('notes', 'like', `${VALIDATION_NOTE}%`).select('id')).delete();
  await db('attendances').where('notes', 'like', `${VALIDATION_NOTE}%`).delete(); // the validation days are written again, shaped for the new contracts
  await db('leave_requests').where({ description: VALIDATION_LEAVE_NOTE }).delete();
  await seedValidation(db);
  await seedPayslips(db);

  const today = new Date();
  const month = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  const written = await db('attendances').where('notes', 'like', `${VALIDATION_NOTE}%`).distinct('employee_id', 'notes').orderBy('employee_id');
  const employeeIds = [...new Map(written.map((row) => [row.employee_id as number, caseOfNote(row.notes as string)])).entries()];
  console.log(`Validation month ${month}: expected (from the days written) against the payslip calculation`);
  for (const [employeeId, caseIndex] of employeeIds) {
    const result = await calculatePayslip(employeeId, month);
    const caseDef = VALIDATION_CASES[caseIndex]!;
    if (!result.ok) { console.log(`#${employeeId} ${caseDef.label}: skipped (${result.reason})`); continue; }
    const unpaid = result.days.unpaid_leave;
    const expectedLoss = result.wage_type === 'monthly' ? caseDef.absentDays + caseDef.halfDays * 0.5 + unpaid + result.days.not_employed : null;
    const expectedOvertime = caseDef.overtimeDays * 90;
    const lossOk = expectedLoss === null || expectedLoss === result.days.loss_of_pay;
    console.log(`#${employeeId} ${caseDef.label}: loss of pay ${result.days.loss_of_pay} days (expected ${expectedLoss ?? 'n/a'}) ${lossOk ? 'OK' : 'DIFF'}; overtime ${result.days.overtime_minutes} min (expected ${expectedOvertime}) ${expectedOvertime === result.days.overtime_minutes ? 'OK' : 'DIFF'}; gross ${result.amounts.gross}, net ${result.amounts.net}`);
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => void db.destroy());
