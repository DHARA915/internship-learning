import type { Knex } from 'knex';

/**
 * Assets, submodule 3: an asset is one purchase of one kind of thing ("Dell Latitude 5440, 10 pieces"); its asset_items are the physical units, each with its own serial number.
 *
 *  - Whether an asset is available is never stored: it is worked out from its items (available while at least one item is `available`).
 *  - `serial_no` is unique across ALL items, ignoring capitals, so a serial number names exactly one unit.
 *  - Deleting an asset removes its items (CASCADE); the allocation tables of the next submodule point at items with RESTRICT, so an item with history is kept.
 *  - Category and batch are RESTRICT: one that assets use cannot be deleted (the services answer first, with the counts).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('assets', (table) => {
    table.increments('id').primary();
    table.string('name', 150).notNullable();
    table.string('serial_start', 60).notNullable();
    table.date('purchase_date').notNullable();
    table.decimal('cost_per_item', 12, 2).notNullable();
    table.integer('category_id').notNullable().references('id').inTable('asset_categories').onDelete('RESTRICT');
    table.integer('batch_id').notNullable().references('id').inTable('asset_batches').onDelete('RESTRICT');
    table.date('warranty_expiry');
    table.string('description', 1000);
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    table.index('category_id');
    table.index('batch_id');
    table.index('warranty_expiry');
  });
  await knex.raw('alter table assets add constraint assets_cost_check check (cost_per_item >= 0)');
  await knex.raw('alter table assets add constraint assets_warranty_check check (warranty_expiry is null or warranty_expiry >= purchase_date)');
  await knex.raw('create index assets_name_idx on assets (lower(name))');

  await knex.schema.createTable('asset_items', (table) => {
    table.increments('id').primary();
    table.integer('asset_id').notNullable().references('id').inTable('assets').onDelete('CASCADE');
    table.string('serial_no', 80).notNullable();
    table.string('status', 10).notNullable().defaultTo('available');
    table.timestamps(true, true);
    table.index(['asset_id', 'status']);
  });
  await knex.raw(`alter table asset_items add constraint asset_items_status_check check (status in ('available', 'allocated', 'damaged', 'lost'))`);
  await knex.raw('create unique index asset_items_serial_unique on asset_items (lower(serial_no))');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('asset_items');
  await knex.schema.dropTableIfExists('assets');
}
