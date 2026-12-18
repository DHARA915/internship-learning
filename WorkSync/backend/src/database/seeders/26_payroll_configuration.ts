import type { Knex } from 'knex';

const COMPONENTS = [
  { name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40, description: '40% of basic pay' },
  { name: 'Conveyance Allowance', kind: 'allowance', calc_type: 'fixed', value: 1600, description: 'Fixed monthly amount' },
  { name: 'Performance Allowance', kind: 'allowance', calc_type: 'percent_of_ctc', value: 5, description: '5% of the monthly CTC' },
  { name: 'Employer PF', kind: 'employer_contribution', calc_type: 'percent_of_basic', value: 12, description: '12% of basic pay, paid by the company inside the CTC' },
  { name: 'Employer Insurance', kind: 'employer_contribution', calc_type: 'fixed', value: 800, description: 'Fixed monthly premium paid by the company inside the CTC' },
  { name: 'Pension Contribution', kind: 'deduction', calc_type: 'percent_of_basic', value: 12, description: '12% of basic pay' },
  { name: 'Payroll Tax', kind: 'deduction', calc_type: 'fixed', value: 120, description: 'Fixed monthly amount' },
];

/** Standard allowances, employer contributions and deductions (development only). One that already exists (same kind and name, capitals ignored) is left as it is, so ones edited in the app are never touched. */
export async function seed(knex: Knex): Promise<void> {
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  for (const component of COMPONENTS) {
    const exists = await knex('salary_components').where({ kind: component.kind }).whereRaw('lower(name) = lower(?)', [component.name]).first('id');
    if (!exists) await knex('salary_components').insert({ ...component, created_by: admin?.id ?? null });
  }
}
