import type { Knex } from 'knex';

/**
 * A contract now points at a real salary structure instead of carrying a free-text name. Existing text is matched to a structure by name
 * (capitals ignored); text that matches nothing leaves the contract without a structure. A structure that contracts use can't be deleted (RESTRICT).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('employee_contracts', (table) => {
    table.integer('salary_structure_id').references('id').inTable('salary_structures').onDelete('RESTRICT');
    table.index('salary_structure_id');
  });
  await knex.raw(`
    update employee_contracts c set salary_structure_id = s.id
    from salary_structures s
    where c.salary_structure is not null and lower(s.name) = lower(c.salary_structure)
  `);
  await knex.schema.alterTable('employee_contracts', (table) => { table.dropColumn('salary_structure'); });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('employee_contracts', (table) => { table.string('salary_structure', 50); });
  await knex.raw('update employee_contracts c set salary_structure = left(s.name, 50) from salary_structures s where s.id = c.salary_structure_id');
  await knex.schema.alterTable('employee_contracts', (table) => { table.dropColumn('salary_structure_id'); });
}
