import type { Knex } from 'knex';

/** From this monthly basic a Monthly contract uses the Senior structure, below it the Standard one. */
const SENIOR_FROM_MONTHLY_BASIC = 8500;

const iso = (date: Date) => date.toISOString().slice(0, 10);
/** The 1st of the month `count` months after the month of `date` (negative = before). */
const addMonthsStart = (date: string, count: number) => iso(new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1 + count, 1)));
const addDays = (date: string, days: number) => { const value = new Date(`${date}T00:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return iso(value); };

/**
 * Demo contracts built from each employee's work information (development only; idempotent: only when there are no contracts yet).
 * Most employees get one Active monthly contract from their joining date; a few are shaped to show what the payslip does with them:
 * a clean split (Expired on a month's last day, then a new Active one on the 1st), one that ended with last month, one that started last month, one fixed term that starts and ends mid-month,
 * a Draft, an hourly one (paid for the hours worked), and one employee with no contract. A contract has no shift or work type: they belong to the employee (and the roster), and payroll reads each day's own shift.
 * A Monthly contract is a yearly basic (the structure adds its allowances and takes its deductions); it is created after the salary structures, because a Monthly contract must have one.
 * Loss-of-pay settings rotate through every combination the payslip supports.
 */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('employee_contracts').first('id')) return;

  const employees = await knex('employees as e')
    .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
    .select('e.id', 'e.first_name', 'e.last_name', 'w.date_joining', 'w.department_id', 'w.job_position_id', 'w.job_role_id', 'w.employee_type_id')
    .orderBy('e.id');
  if (!employees.length) return;
  const structureIds = new Map((await knex('salary_structures').select('id', 'name')).map((row) => [row.name as string, row.id as number]));
  if (!structureIds.has('Standard Employee')) return;

  const fullTimeIds = new Set((await knex('employee_types').whereRaw("lower(name) in ('full-time', 'full time', 'fulltime')").select('id')).map((row) => row.id as number));
  const today = new Date();
  const lastMonthStart = iso(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1)));
  const lastMonthEnd = addDays(iso(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1))), -1);
  const thisMonthStart = iso(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)));

  const rows: Record<string, unknown>[] = [];
  employees.forEach((employee, index) => {
    if (index === employees.length - 1 && employees.length > 12) return; // one employee with no contract
    const name = `${employee.first_name} ${employee.last_name ?? ''}`.trim();
    // The first contract starts on the day the employee joined (a contract can't start before it).
    const joined = employee.date_joining ? iso(new Date(employee.date_joining)) : '2024-01-01';
    // Monthly basic from 4,000 to about 10,500; the yearly figure is what the contract stores.
    const monthlyBasic = 4000 + ((index * 750) % 6000) + (index % 2 ? 500 : 0);
    const annualBasic = monthlyBasic * 12;
    const structureId = structureIds.get(monthlyBasic >= SENIOR_FROM_MONTHLY_BASIC ? 'Senior Employee' : 'Standard Employee')!;
    const lopOptions = [
      { calculate_daily_leave_amount: true, daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'working_days' },
      { calculate_daily_leave_amount: true, daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'calendar_days' },
      { calculate_daily_leave_amount: true, daily_leave_amount_base: 'gross_pay', daily_leave_amount_divisor: 'working_days' },
      { calculate_daily_leave_amount: true, daily_leave_amount_base: 'gross_pay', daily_leave_amount_divisor: 'working_days' },
      { calculate_daily_leave_amount: false, deduction_for_one_leave_amount: Math.round(monthlyBasic / 30) },
    ];
    const lop = lopOptions[index % lopOptions.length]!;
    const base = {
      employee_id: employee.id, contract_name: `${name} — Standard`, contract_status: 'active', contract_start_date: joined,
      wage_type: 'monthly', pay_frequency: 'monthly', wage: monthlyBasic, annual_basic: annualBasic, salary_structure_id: structureId, hourly_wage: null,
      department_id: employee.department_id, job_position_id: employee.job_position_id, job_role_id: employee.job_role_id,
      deduct_leave_from_basic_pay: true,
      // The company's PF and gratuity are counted in the CTC for Full-Time employees (the form's default); HR can change it per contract.
      employer_contributions: fullTimeIds.has(employee.employee_type_id as number),
      deduction_for_one_leave_amount: 0, ...lop,
    };
    if (index === 3 && joined < lastMonthStart) {
      rows.push({ ...base, contract_name: `${name} — Probation`, contract_status: 'expired', contract_end_date: addDays(lastMonthStart, -1), annual_basic: Math.round(annualBasic * 0.9), wage: Math.round((annualBasic * 0.9) / 12), ...lop, calculate_daily_leave_amount: true, daily_leave_amount_base: 'basic_pay' });
      rows.push({ ...base, contract_name: `${name} — Confirmed`, contract_start_date: lastMonthStart });
    } else if (index === 5) rows.push({ ...base, contract_name: `${name} — Fixed term`, contract_status: 'expired', contract_end_date: lastMonthEnd }); // ended with last month: its last payslip is last month's
    else if (index === 7) rows.push({ ...base, contract_name: `${name} — Started last month`, contract_start_date: lastMonthStart > joined ? lastMonthStart : joined });
    else if (index === 9) rows.push({ ...base, contract_name: `${name} — Renewal (draft)`, contract_status: 'draft', contract_start_date: thisMonthStart > joined ? thisMonthStart : joined });
    else if (index === 12) rows.push({ ...base, contract_name: `${name} — Hourly`, wage_type: 'hourly', wage: 25, hourly_wage: 25, annual_basic: null, employer_contributions: false, salary_structure_id: structureIds.get('Hourly Employee') ?? null, deduct_leave_from_basic_pay: false, calculate_daily_leave_amount: false, deduction_for_one_leave_amount: 0 });
    else if (index === 20 && joined < addMonthsStart(thisMonthStart, -3)) {
      // A fixed term that starts and ends in the middle of a month: 9th of the month three months ago to the 12th of last month. The first and last month are paid per working day inside it.
      rows.push({ ...base, contract_name: `${name} — Fixed term (part months)`, contract_status: 'expired', contract_start_date: addDays(addMonthsStart(thisMonthStart, -3), 8), contract_end_date: addDays(lastMonthStart, 11) });
    } else if (index === 15 && joined <= addMonthsStart(thisMonthStart, -3)) {
      // A three-month fixed term (Sep–Nov): one payslip for each of its months, none after it.
      rows.push({ ...base, contract_name: `${name} — Fixed term (3 months)`, contract_status: 'expired', contract_start_date: addMonthsStart(thisMonthStart, -3), contract_end_date: lastMonthEnd });
    } else rows.push(base);
  });
  await knex('employee_contracts').insert(rows);
}
