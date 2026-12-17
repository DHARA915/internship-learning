import type { Knex } from 'knex';

const NAME = 'Standard Employee';
const COMPONENT_NAMES = ['House Rent Allowance', 'Special Allowance', 'Pension Contribution', 'Payroll Tax'];

/** One demo structure, "Standard Employee", made of the four standard components (development only). Left alone when it already exists, so one edited in the app is never touched. */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('salary_structures').whereRaw('lower(name) = lower(?)', [NAME]).first('id')) return;
  const components = await knex('salary_components').whereIn('name', COMPONENT_NAMES).select('id');
  if (!components.length) return;
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const [created] = await knex('salary_structures').insert({ name: NAME, description: 'Basic pay with house rent, special allowance, pension and payroll tax', created_by: admin?.id ?? null }).returning('id');
  await knex('salary_structure_components').insert(components.map((component) => ({ structure_id: created.id, component_id: component.id })));
}
