import { db } from '../../config/database.js';
import type { EngineContract } from '../../services/payroll/payroll.payslip.engine.js';

const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);

export interface SourceContract extends EngineContract {
  id: number; contract_name: string; contract_status: string; wage_type: 'monthly' | 'hourly'; hourly_wage: number | null; wage: number; annual_basic: number | null;
  contract_start_date: string; contract_end_date: string | null; salary_structure_id: number | null;
}
export interface SourceAttendanceDay { date: string; is_validated: boolean; clock_status: string; worked_minutes: number; minimum_minutes: number; grace_minutes: number; approved_overtime_minutes: number }

/** What a payslip is worked out from, read without changing anything. */
export const payslipSourceRepository = {
  /** The contract that counts for pay in a month: active, expired or terminated, overlapping it; the latest start wins if two touch the month. */
  async contractForMonth(employeeId: number, from: string, to: string): Promise<SourceContract | undefined> {
    const row = await db('employee_contracts').where({ employee_id: employeeId }).whereIn('contract_status', ['active', 'expired', 'terminated'])
      .andWhere('contract_start_date', '<=', to).andWhere((inner) => inner.whereNull('contract_end_date').orWhere('contract_end_date', '>=', from))
      .orderBy('contract_start_date', 'desc')
      .first('id', 'contract_name', 'contract_status', 'wage_type', 'hourly_wage', 'wage', 'annual_basic', 'salary_structure_id', 'deduct_leave_from_basic_pay',
        'calculate_daily_leave_amount', 'deduction_for_one_leave_amount', 'daily_leave_amount_base', 'daily_leave_amount_divisor',
        DATE('contract_start_date', 'contract_start_date'), DATE('contract_end_date', 'contract_end_date'));
    return row && { ...row, wage: Number(row.wage), hourly_wage: row.hourly_wage === null ? null : Number(row.hourly_wage), annual_basic: row.annual_basic === null ? null : Number(row.annual_basic), deduction_for_one_leave_amount: Number(row.deduction_for_one_leave_amount) };
  },

  /** Every contract the employee has, newest first, whatever its status: used to say why no contract covers a month. */
  async contractsOf(employeeId: number): Promise<{ contract_name: string; contract_status: string; contract_start_date: string; contract_end_date: string | null }[]> {
    return db('employee_contracts').where({ employee_id: employeeId }).orderBy('contract_start_date', 'desc')
      .select('contract_name', 'contract_status', DATE('contract_start_date', 'contract_start_date'), DATE('contract_end_date', 'contract_end_date'));
  },

  async companyOf(employeeId: number): Promise<number | null> {
    return (await db('employee_work_info').where({ employee_id: employeeId }).first('company_id'))?.company_id ?? null;
  },

  /** The day the employee joined (null when unknown): pay never starts before it, even when the contract covers the whole month. */
  async joiningDate(employeeId: number): Promise<string | null> {
    const row = await db('employee_work_info').where({ employee_id: employeeId }).first(db.raw("to_char(date_joining, 'YYYY-MM-DD') as date_joining"));
    return row?.date_joining ?? null;
  },

  /** The days the employee has an attendance row for in the month. */
  async attendanceDays(employeeId: number, from: string, to: string): Promise<SourceAttendanceDay[]> {
    return db('attendances').where({ employee_id: employeeId }).whereBetween('attendance_date', [from, to])
      .select(DATE('attendance_date', 'date'), 'is_validated', 'clock_status', 'worked_minutes', 'minimum_minutes', 'grace_minutes', db.raw("case when ot_status = 'approved' then approved_overtime_minutes else 0 end as approved_overtime_minutes"));
  },
};
