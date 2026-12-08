import type { Knex } from 'knex';

/** One active "Standard" contract per seeded employee (idempotent: only when there are no contracts yet). */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('employee_contracts').first('id')) return;

  const employees = await knex('employees as e')
    .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
    .select('e.id', 'e.first_name', 'e.last_name', 'w.date_joining', 'w.department_id', 'w.job_position_id', 'w.job_role_id', 'w.shift_id', 'w.work_type_id')
    .orderBy('e.id');

  const rows = employees.map((employee, index) => {
    const wage = 4000 + ((index * 750) % 6000);
    return {
      employee_id: employee.id,
      contract_name: `${employee.first_name} ${employee.last_name ?? ''}`.trim() + ' — Standard',
      contract_status: 'active',
      contract_start_date: employee.date_joining ?? '2024-01-01',
      wage_type: 'monthly',
      pay_frequency: 'monthly',
      wage,
      monthly_ctc: index % 3 === 0 ? Math.round(wage * 1.3) : null,
      hourly_wage: index % 4 === 0 ? Math.round(wage / 160) : null,
      filing_status: 'India — New Regime (FY 2025-26)',
      salary_structure: 'Standard',
      department_id: employee.department_id, job_position_id: employee.job_position_id, job_role_id: employee.job_role_id,
      shift_id: employee.shift_id, work_type_id: employee.work_type_id,
    };
  });
  if (rows.length) await knex('employee_contracts').insert(rows);
}
