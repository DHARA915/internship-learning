import type { Knex } from 'knex';

/**
 * A salary structure only says WHICH allowances and deductions apply; their values live on the components and the payslip works the amounts out
 * from the employee's contract wage. A different amount for some employees is a different structure, so the per-structure override goes.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('salary_structure_components', (table) => { table.dropColumn('value_override'); });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('salary_structure_components', (table) => { table.decimal('value_override', 12, 2); });
  await knex.raw('alter table salary_structure_components add constraint salary_structure_components_override_check check (value_override is null or value_override >= 0)');
}
