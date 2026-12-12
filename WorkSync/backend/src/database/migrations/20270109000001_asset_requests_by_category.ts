import type { Knex } from 'knex';

/**
 * An employee asks for a kind of asset (a category) and says what for (the description); HR decides which asset and which unit to give when approving.
 * So `asset_requests` points at a category instead of an asset, and `reason` becomes `description`. Existing requests keep their meaning: their category is the category
 * of the asset they asked for.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('asset_requests', (table) => {
    table.integer('category_id').references('id').inTable('asset_categories').onDelete('RESTRICT');
  });
  await knex.raw('update asset_requests r set category_id = a.category_id from assets a where a.id = r.asset_id');
  await knex.schema.alterTable('asset_requests', (table) => {
    table.dropColumn('asset_id');
    table.renameColumn('reason', 'description');
  });
  await knex.raw('alter table asset_requests alter column category_id set not null');
  await knex.schema.alterTable('asset_requests', (table) => { table.index(['employee_id', 'category_id', 'status']); });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('asset_requests', (table) => {
    table.dropIndex(['employee_id', 'category_id', 'status']);
    table.renameColumn('description', 'reason');
    table.integer('asset_id').references('id').inTable('assets').onDelete('RESTRICT');
  });
  await knex.raw('update asset_requests r set asset_id = (select min(a.id) from assets a where a.category_id = r.category_id)');
  await knex.schema.alterTable('asset_requests', (table) => { table.dropColumn('category_id'); });
}
