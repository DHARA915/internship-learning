import type { Knex } from 'knex';

/** Monthly structures split a monthly CTC (the basic is a share of it); the Hourly one only adds to the hours' pay. */
export const STRUCTURES = [
  {
    name: 'Standard Employee', description: 'Basic 50% of the CTC, house rent, conveyance, employer PF and insurance, pension and payroll tax', pay_type: 'monthly', basic_percent: 50,
    components: ['House Rent Allowance', 'Conveyance Allowance', 'Employer PF', 'Employer Insurance', 'Pension Contribution', 'Payroll Tax'],
  },
  {
    name: 'Senior Employee', description: 'Standard pay plus a performance allowance of 5% of the CTC', pay_type: 'monthly', basic_percent: 50,
    components: ['House Rent Allowance', 'Conveyance Allowance', 'Performance Allowance', 'Employer PF', 'Employer Insurance', 'Pension Contribution', 'Payroll Tax'],
  },
  { name: 'Hourly Employee', description: 'Hours worked × the hourly wage, with pension and payroll tax taken off', pay_type: 'hourly', basic_percent: null, components: ['Pension Contribution', 'Payroll Tax'] },
] as const;

/**
 * The demo salary structures (development only). A structure that already exists is left alone, so one edited in the app is never touched.
 * Contracts get theirs from the contract seeder, which runs after this one (a Monthly contract cannot exist without a structure).
 */
export async function seed(knex: Knex): Promise<void> {
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  for (const wanted of STRUCTURES) {
    if (await knex('salary_structures').whereRaw('lower(name) = lower(?)', [wanted.name]).first('id')) continue;
    const components = await knex('salary_components').whereIn('name', [...wanted.components]).select('id');
    if (!components.length) continue;
    const [structure] = await knex('salary_structures').insert({
      name: wanted.name, description: wanted.description, pay_type: wanted.pay_type, basic_percent: wanted.basic_percent, created_by: admin?.id ?? null,
    }).returning('id');
    await knex('salary_structure_components').insert(components.map((component) => ({ structure_id: structure.id, component_id: component.id })));
  }
}
