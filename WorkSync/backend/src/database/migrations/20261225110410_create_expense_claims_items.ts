import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('expense_claim_items', (table) => {
    table.increments('id').primary();
    table.integer('claim_id').notNullable().references('id').inTable('expense_claims').onDelete('CASCADE');
    table.integer('category_id').notNullable().references('id').inTable('expense_categories').onDelete('RESTRICT');
    table.decimal('amount', 12, 2).notNullable();
    table.date('expense_date').notNullable();
    table.string('description', 500);
    table.string('bill_url', 500); 
    table.index('claim_id');
    table.index('category_id');
  });
  await knex.raw('alter table expense_claim_items add constraint expense_claim_items_amount_check check (amount > 0)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('expense_claim_items');
}