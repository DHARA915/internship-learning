import type { Knex } from 'knex';

/**
 * Assets, submodule 1: the categories (Laptop, Mobile Phone, Furniture ...) maintained in Settings → Asset Categories and picked in the Create Asset form.
 * The name is unique ignoring capitals, so "laptop" and "Laptop" cannot both exist. Assets (a later migration) refer to a category with ON DELETE RESTRICT.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('asset_categories', (table) => {
    table.increments('id').primary();
    table.string('name', 100).notNullable();
    table.string('description', 500);
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw('create unique index asset_categories_name_unique on asset_categories (lower(name))');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('asset_categories');
}
