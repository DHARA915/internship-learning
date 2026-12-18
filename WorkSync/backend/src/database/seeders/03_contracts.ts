import type { Knex } from 'knex';

/** Same text as the structure seeder looks for: this contract is left without a salary structure. */
const NO_STRUCTURE_NOTE = 'Basic pay only (no salary structure).';

const iso = (date: Date) => date.toISOString().slice(0, 10);
/** The 1st of the month `count` months after the month of `date` (negative = before). */
const addMonthsStart = (date: string, count: number) => iso(new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1 + count, 1)));
const addDays = (date: string, days: number) => { const value = new Date(`${date}T00:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return iso(value); };

/**
 * Demo contracts built from each employee's work information (development only; idempotent: only when there are no contracts yet).
 * Most employees get one Active monthly contract from their joining date; a few are shaped to show what the payslip does with them:
 * a clean split (Expired on a month's last day, then a new Active one on the 1st), one that ended with last month, one that started last month,
 * a Draft, an hourly one (paid for the hours worked), a different shift/work type from the employee's, one with no structure, and one employee with no contract.
 * Loss-of-pay settings rotate through every combination the payslip supports.
 */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('employee_contracts').first('id')) return;

  const employees = await knex('employees as e')
    .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
    .select('e.id', 'e.first_name', 'e.last_name', 'w.date_joining', 'w.department_id', 'w.job_position_id', 'w.job_role_id', 'w.shift_id', 'w.work_type_id')
    .orderBy('e.id');
  if (!employees.length) return;

  const today = new Date();
  const lastMonthStart = iso(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1)));
  const lastMonthEnd = addDays(iso(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1))), -1);
  const thisMonthStart = iso(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)));
  const [otherShift, otherWorkType] = await Promise.all([knex('shifts').orderBy('id', 'desc').first('id'), knex('work_types').orderBy('id', 'desc').first('id')]);

  const rows: Record<string, unknown>[] = [];
  employees.forEach((employee, index) => {
    if (index === employees.length - 1 && employees.length > 12) return; // one employee with no contract
    const name = `${employee.first_name} ${employee.last_name ?? ''}`.trim();
    // Contracts cover whole months, so the first one starts on the 1st of the month the employee joined.
    const joined = `${(employee.date_joining ? iso(new Date(employee.date_joining)) : '2024-01-01').slice(0, 7)}-01`;
    const wage = 4000 + ((index * 750) % 6000) + (index % 2 ? 500 : 0);
    const lopOptions = [
      { calculate_daily_leave_amount: true, daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'working_days' },
      { calculate_daily_leave_amount: true, daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'calendar_days' },
      { calculate_daily_leave_amount: true, daily_leave_amount_base: 'gross_pay', daily_leave_amount_divisor: 'working_days' },
      { calculate_daily_leave_amount: true, daily_leave_amount_base: 'monthly_ctc', daily_leave_amount_divisor: 'working_days' },
      { calculate_daily_leave_amount: false, deduction_for_one_leave_amount: Math.round(wage / 30) },
    ];
    const lop = lopOptions[index % lopOptions.length]!;
    const needsCtc = lop.daily_leave_amount_base === 'monthly_ctc';
    const base = {
      employee_id: employee.id, contract_name: `${name} — Standard`, contract_status: 'active', contract_start_date: joined,
      wage_type: 'monthly', pay_frequency: 'monthly', wage, monthly_ctc: needsCtc || index % 3 === 0 ? Math.round(wage * 1.3) : null, hourly_wage: null,
      department_id: employee.department_id, job_position_id: employee.job_position_id, job_role_id: employee.job_role_id,
      shift_id: employee.shift_id, work_type_id: employee.work_type_id, deduct_leave_from_basic_pay: true,
      deduction_for_one_leave_amount: 0, ...lop,
    };
    if (index === 1) rows.push({ ...base, contract_name: `${name} — Night shift`, shift_id: otherShift?.id ?? base.shift_id, work_type_id: otherWorkType?.id ?? base.work_type_id }); // differs from the employee's own
    else if (index === 3 && joined < lastMonthStart) {
      rows.push({ ...base, contract_name: `${name} — Probation`, contract_status: 'expired', contract_end_date: addDays(lastMonthStart, -1), wage: Math.round(wage * 0.85), monthly_ctc: null, ...lop, calculate_daily_leave_amount: true, daily_leave_amount_base: 'basic_pay' });
      rows.push({ ...base, contract_name: `${name} — Confirmed`, contract_start_date: lastMonthStart });
    } else if (index === 5) rows.push({ ...base, contract_name: `${name} — Fixed term`, contract_status: 'expired', contract_end_date: lastMonthEnd }); // ended with last month: its last payslip is last month's
    else if (index === 7) rows.push({ ...base, contract_name: `${name} — Started last month`, contract_start_date: lastMonthStart > joined ? lastMonthStart : joined });
    else if (index === 9) rows.push({ ...base, contract_name: `${name} — Renewal (draft)`, contract_status: 'draft', contract_start_date: thisMonthStart > joined ? thisMonthStart : joined });
    else if (index === 12) rows.push({ ...base, contract_name: `${name} — Hourly`, wage_type: 'hourly', wage: 25, hourly_wage: 25, monthly_ctc: null, deduct_leave_from_basic_pay: false, calculate_daily_leave_amount: false, deduction_for_one_leave_amount: 0 });
    else if (index === 13) rows.push({ ...base, contract_name: `${name} — Basic only`, note: NO_STRUCTURE_NOTE });
    else if (index === 15 && joined <= addMonthsStart(thisMonthStart, -3)) {
      // A three-month fixed term (Sep–Nov): one payslip for each of its months, none after it.
      rows.push({ ...base, contract_name: `${name} — Fixed term (3 months)`, contract_status: 'expired', contract_start_date: addMonthsStart(thisMonthStart, -3), contract_end_date: lastMonthEnd });
    } else rows.push(base);
  });
  await knex('employee_contracts').insert(rows);
}
