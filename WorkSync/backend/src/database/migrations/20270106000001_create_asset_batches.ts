import type { Knex } from 'knex';

/**
 * Assets, submodule 2: the batches (purchase lots such as "BATCH-2026-04") that assets are grouped under. The batch number is unique ignoring capitals.
 * Assets (a later migration) refer to a batch with ON DELETE RESTRICT, so a batch that is in use cannot be deleted.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('asset_batches', (table) => {
    table.increments('id').primary();
    table.string('batch_number', 50).notNullable();
    table.string('description', 500);
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw('create unique index asset_batches_number_unique on asset_batches (lower(batch_number))');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('asset_batches');
}
