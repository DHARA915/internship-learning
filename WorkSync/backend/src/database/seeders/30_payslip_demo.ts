import type { Knex } from 'knex';
import { addDays, monthRange } from '../../utils/leaveCalendar.js';
import { calculatePayslip } from '../../services/payroll/payroll.payslip.calculator.js';
import { validationMonths } from './29_payslip_validation_demo.js';
import { payslipRepository } from '../../repositories/payroll/payroll.payslip.repository.js';

/**
 * Demo payslips of the last finished month (development only; written only while there are no payslips): every employee whose month can be paid gets one,
 * the first third stay Draft, the next third are Confirmed and the rest are Paid, so every status and every action shows in the list.
 * Employees the calculator refuses (for example attendance days that are not confirmed) simply have none, which is what Generate's "Skipped" shows.
 */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('payslips').first('id')) return;
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  if (!admin) return;
  const today = new Date();
  const month = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  const period = monthRange(month);
  // Only people who still work here get payslips (a person who left has no months to pay).
  const employeeIds = (await knex('employee_contracts as c').join('employees as e', 'e.id', 'c.employee_id').where('e.is_active', true).distinct('c.employee_id').orderBy('c.employee_id')).map((row) => row.employee_id as number);

  // The people the demo logins belong to always have a Paid payslip, so the employee's own view is never empty.
  const loginIds = new Set((await knex('users').whereIn('username', ['employee', 'manager', 'hrexecutive', 'hrmanager']).select('employee_id')).map((row) => row.employee_id as number));
  const made: number[] = [];
  const owners: number[] = [];
  for (const employeeId of employeeIds) {
    const result = await calculatePayslip(employeeId, month);
    if (!result.ok) continue;
    const meta = await payslipRepository.snapshotMeta(employeeId, result.contract_id, result.structure_id);
    const id = await payslipRepository.save(result, meta, period, admin.id as number);
    if (loginIds.has(employeeId)) owners.push(id); else made.push(id);
  }
  const third = Math.ceil(made.length / 3);
  const confirmed = [...made.slice(third), ...owners];
  const paid = [...made.slice(third * 2), ...owners];
  const paidOn = [addDays(period.end, 3)].map((date) => (date > today.toISOString().slice(0, 10) ? today.toISOString().slice(0, 10) : date))[0]!;
  // A year of history: the months before the last three are already Paid (a company pays every month), so the Payslips list and each person's own list look
  // lived in. The last three months are left for Generate (the last one has demo payslips in every status, above).
  const history = validationMonths().slice(3);
  const historyIds: number[] = [];
  for (const oldMonth of history) {
    const oldPeriod = monthRange(oldMonth);
    for (const employeeId of employeeIds) {
      const result = await calculatePayslip(employeeId, oldMonth);
      if (!result.ok) continue;
      const meta = await payslipRepository.snapshotMeta(employeeId, result.contract_id, result.structure_id);
      historyIds.push(await payslipRepository.save(result, meta, oldPeriod, admin.id as number));
    }
    if (historyIds.length) {
      await payslipRepository.setStatus(historyIds, ['draft'], 'confirmed', admin.id as number);
      await payslipRepository.setStatus(historyIds, ['confirmed'], 'paid', admin.id as number, addDays(oldPeriod.end, 3));
      historyIds.length = 0;
    }
  }
  if (confirmed.length) await payslipRepository.setStatus(confirmed, ['draft'], 'confirmed', admin.id as number);
  if (paid.length) await payslipRepository.setStatus(paid, ['confirmed'], 'paid', admin.id as number, paidOn);
}

