import type { Knex } from "knex";


export async function up(knex: Knex): Promise<void> {
await knex.schema.createTable('expense_categories', (table) => {
    table.increments('id').primary();
    table.string('name', 100).notNullable();
    table.timestamps(true, true); // created_at, updated_at
  });
  // Same name in any letter case counts as a duplicate ("Travel" and "travel").
  await knex.raw('create unique index expense_categories_name_unique on expense_categories (lower(name))');
}


export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTableIfExists('expense_categories');
}

