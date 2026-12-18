import type { Knex } from 'knex';

/** Basic pay only: the demo contract that deliberately has no structure carries this note, so the seeder leaves it without one. */
export const NO_STRUCTURE_NOTE = 'Basic pay only (no salary structure).';
/** Contracts at or above this wage get the Senior structure. */
const SENIOR_FROM = 8500;
const STRUCTURES = [
  { name: 'Standard Employee', description: 'Basic pay with house rent, special allowance, pension and payroll tax', components: ['House Rent Allowance', 'Special Allowance', 'Pension Contribution', 'Payroll Tax'] },
  { name: 'Senior Employee', description: 'Standard pay plus a performance allowance', components: ['House Rent Allowance', 'Special Allowance', 'Performance Allowance', 'Pension Contribution', 'Payroll Tax'] },
];

/**
 * Two demo structures, and every contract that has none yet uses one (development only): Senior from a wage of ${SENIOR_FROM}, otherwise Standard.
 * A structure that already exists is left alone, so one edited in the app is never touched; contracts that already have a structure are not changed.
 */
export async function seed(knex: Knex): Promise<void> {
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const ids: Record<string, number> = {};
  for (const wanted of STRUCTURES) {
    let structure = await knex('salary_structures').whereRaw('lower(name) = lower(?)', [wanted.name]).first('id');
    if (!structure) {
      const components = await knex('salary_components').whereIn('name', wanted.components).select('id');
      if (!components.length) continue;
      [structure] = await knex('salary_structures').insert({ name: wanted.name, description: wanted.description, created_by: admin?.id ?? null }).returning('id');
      await knex('salary_structure_components').insert(components.map((component) => ({ structure_id: structure.id, component_id: component.id })));
    }
    ids[wanted.name] = structure.id;
  }
  const open = () => knex('employee_contracts').whereNull('salary_structure_id').andWhere((builder) => builder.whereNull('note').orWhereNot('note', NO_STRUCTURE_NOTE));
  if (ids['Senior Employee']) await open().andWhere('wage', '>=', SENIOR_FROM).update({ salary_structure_id: ids['Senior Employee'] });
  if (ids['Standard Employee']) await open().update({ salary_structure_id: ids['Standard Employee'] });
}
