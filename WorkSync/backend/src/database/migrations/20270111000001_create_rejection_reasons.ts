import type { Knex } from 'knex';

/** Recruitment configuration: the reasons a candidate can be rejected for. The name is unique ignoring capitals. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('rejection_reasons', (table) => {
    table.increments('id').primary();
    table.string('name', 150).notNullable();
    table.boolean('is_active').notNullable().defaultTo(true);
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw('create unique index rejection_reasons_name_unique on rejection_reasons (lower(name))');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('rejection_reasons');
}
