import type { Knex } from 'knex';

/** Monthly structures add allowances to the contract's basic and take deductions off; the Hourly one does the same on the pay for the hours worked. */
export const STRUCTURES = [
  {
    name: 'Standard Employee', description: 'House rent and conveyance added to the basic, employee PF and professional tax taken off', pay_type: 'monthly',
    components: ['House Rent Allowance', 'Conveyance Allowance', 'Employee PF', 'Professional Tax'],
  },
  {
    name: 'Senior Employee', description: 'Standard pay plus a performance allowance of 15% of basic', pay_type: 'monthly',
    components: ['House Rent Allowance', 'Conveyance Allowance', 'Performance Allowance', 'Employee PF', 'Professional Tax'],
  },
  { name: 'Hourly Employee', description: 'Hours worked × the hourly wage, with employee PF and professional tax taken off', pay_type: 'hourly', components: ['Employee PF', 'Professional Tax'] },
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
      name: wanted.name, description: wanted.description, pay_type: wanted.pay_type, created_by: admin?.id ?? null,
    }).returning('id');
    await knex('salary_structure_components').insert(components.map((component) => ({ structure_id: structure.id, component_id: component.id })));
  }
}
