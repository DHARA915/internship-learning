import type { Knex } from 'knex';

/**
 * Payroll → Configuration → Salary Structures: a named bundle of allowances and deductions that a contract points at.
 * A structure's rows go with it; a component that a structure uses can't be deleted (RESTRICT, the service answers 409 first).
 * `value_override` replaces the component's own value inside this structure only; empty means "use the component's value".
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('salary_structures', (table) => {
    table.increments('id').primary();
    table.string('name', 100).notNullable();
    table.string('description', 255);
    table.boolean('is_active').notNullable().defaultTo(true);
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw('create unique index salary_structures_name_unique on salary_structures (lower(name))');

  await knex.schema.createTable('salary_structure_components', (table) => {
    table.increments('id').primary();
    table.integer('structure_id').notNullable().references('id').inTable('salary_structures').onDelete('CASCADE');
    table.integer('component_id').notNullable().references('id').inTable('salary_components').onDelete('RESTRICT');
    table.decimal('value_override', 12, 2);
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.unique(['structure_id', 'component_id']);
    table.index('component_id');
  });
  await knex.raw('alter table salary_structure_components add constraint salary_structure_components_override_check check (value_override is null or value_override >= 0)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('salary_structure_components');
  await knex.schema.dropTableIfExists('salary_structures');
}
