import type { Knex } from 'knex';

/**
 * Leave balances (Assigned Leave and Leave Balance):
 *
 *  - leave_balances: one row per employee and leave type. `assigned_days` is what HR gave for the cycle, `carryforward_days` what came over from the
 *    last one, `used_days` what approved leave has taken. Available = assigned + carry forward - used (the requests step later also holds back the days
 *    of requests still waiting for a decision).
 *  - leave_ledger: every change to a balance (assigned, adjusted, used, refunded ...), who made it and the balance after it, so any figure can be explained.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('leave_balances', (table) => {
    table.increments('id').primary();
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    table.integer('leave_type_id').notNullable().references('id').inTable('leave_types').onDelete('RESTRICT');
    table.decimal('assigned_days', 6, 1).notNullable().defaultTo(0);
    table.decimal('carryforward_days', 6, 1).notNullable().defaultTo(0);
    table.decimal('used_days', 6, 1).notNullable().defaultTo(0);
    table.date('assigned_date').notNullable();
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    table.unique(['employee_id', 'leave_type_id']);
    table.index('leave_type_id');
  });
  await knex.raw('alter table leave_balances add constraint leave_balances_days_check check (assigned_days >= 0 and carryforward_days >= 0 and used_days >= 0)');

  await knex.schema.createTable('leave_ledger', (table) => {
    table.increments('id').primary();
    table.integer('balance_id').notNullable().references('id').inTable('leave_balances').onDelete('CASCADE');
    // + adds days, - takes them (used); the reason says which.
    table.decimal('change_days', 6, 1).notNullable();
    table.string('reason', 20).notNullable();
    table.decimal('balance_after', 6, 1).notNullable();
    table.string('note', 200);
    table.integer('actor_id').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index('balance_id');
  });
  await knex.raw(`alter table leave_ledger add constraint leave_ledger_reason_check check (reason in ('assigned', 'carryforward', 'adjusted', 'used', 'refunded', 'reset'))`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('leave_ledger');
  await knex.schema.dropTableIfExists('leave_balances');
}
