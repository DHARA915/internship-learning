import type { Knex } from 'knex';

/**
 * Assets, submodule 4: an employee asks for an asset, HR picks the unit when approving, and the employee later returns it.
 *
 *  - asset_requests: requested → approved or rejected (then final). Only the employee's own, and only while it waits can they change it.
 *  - asset_allocations: made by an approval, one per request: one unit (an item) with one employee from `assigned_at` until `returned_at` (set when a return is approved).
 *    A unit can be with only one person at a time (partial unique index on open allocations).
 *  - asset_returns: the employee gives it back (condition healthy / minor / major / lost). requested → approved or rejected; only one open return per allocation.
 *    Approving sets the unit's status: healthy or minor → available again, major → damaged, lost → lost.
 *  Everything that points at employees, assets and items is RESTRICT: history is never lost to a delete.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('asset_requests', (table) => {
    table.increments('id').primary();
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('RESTRICT');
    table.integer('asset_id').notNullable().references('id').inTable('assets').onDelete('RESTRICT');
    table.string('reason', 1000).notNullable();
    table.string('status', 10).notNullable().defaultTo('requested');
    table.integer('decided_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('decided_at', { useTz: true });
    table.string('decision_reason', 500);
    table.timestamps(true, true);
    table.index(['employee_id', 'status']);
    table.index(['status', 'created_at']);
  });
  await knex.raw(`alter table asset_requests add constraint asset_requests_status_check check (status in ('requested', 'approved', 'rejected'))`);

  await knex.schema.createTable('asset_allocations', (table) => {
    table.increments('id').primary();
    table.integer('request_id').notNullable().unique().references('id').inTable('asset_requests').onDelete('RESTRICT');
    table.integer('asset_item_id').notNullable().references('id').inTable('asset_items').onDelete('RESTRICT');
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('RESTRICT');
    table.date('assigned_at').notNullable().defaultTo(knex.fn.now());
    table.integer('assigned_by').references('id').inTable('users').onDelete('SET NULL');
    table.string('image_url', 500);
    table.string('image_name', 255);
    table.date('returned_at');
    table.timestamps(true, true);
    table.index('employee_id');
    table.index('asset_item_id');
  });
  await knex.raw('create unique index asset_allocations_open_item_unique on asset_allocations (asset_item_id) where returned_at is null');

  await knex.schema.createTable('asset_returns', (table) => {
    table.increments('id').primary();
    table.integer('allocation_id').notNullable().references('id').inTable('asset_allocations').onDelete('RESTRICT');
    table.string('return_condition', 10).notNullable();
    table.date('return_date').notNullable();
    table.string('note', 1000);
    table.string('image_url', 500);
    table.string('image_name', 255);
    table.string('status', 10).notNullable().defaultTo('requested');
    table.integer('decided_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('decided_at', { useTz: true });
    table.string('decision_reason', 500);
    table.timestamps(true, true);
    table.index(['status', 'created_at']);
  });
  await knex.raw(`alter table asset_returns add constraint asset_returns_condition_check check (return_condition in ('healthy', 'minor', 'major', 'lost'))`);
  await knex.raw(`alter table asset_returns add constraint asset_returns_status_check check (status in ('requested', 'approved', 'rejected'))`);
  await knex.raw(`create unique index asset_returns_open_unique on asset_returns (allocation_id) where status = 'requested'`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('asset_returns');
  await knex.schema.dropTableIfExists('asset_allocations');
  await knex.schema.dropTableIfExists('asset_requests');
}
