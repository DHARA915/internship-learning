import type { Knex } from 'knex';

const NAME = 'Standard Employee';
const COMPONENT_NAMES = ['House Rent Allowance', 'Special Allowance', 'Pension Contribution', 'Payroll Tax'];

/**
 * One demo structure, "Standard Employee", made of the four standard components, and every contract that has no structure yet uses it (development only).
 * A structure that already exists is left alone, so one edited in the app is never touched; contracts that already have a structure are not changed.
 */
export async function seed(knex: Knex): Promise<void> {
  let structure = await knex('salary_structures').whereRaw('lower(name) = lower(?)', [NAME]).first('id');
  if (!structure) {
    const components = await knex('salary_components').whereIn('name', COMPONENT_NAMES).select('id');
    if (!components.length) return;
    const admin = await knex('users').where({ username: 'admin' }).first('id');
    [structure] = await knex('salary_structures').insert({ name: NAME, description: 'Basic pay with house rent, special allowance, pension and payroll tax', created_by: admin?.id ?? null }).returning('id');
    await knex('salary_structure_components').insert(components.map((component) => ({ structure_id: structure.id, component_id: component.id })));
  }
  await knex('employee_contracts').whereNull('salary_structure_id').update({ salary_structure_id: structure.id });
}
