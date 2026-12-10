import type { Knex } from 'knex';

/**
 * Balance cycles (the reset / carry-forward job):
 *  - cycle_start: the date the balance's current cycle began. A balance is reset when its leave type's latest reset date is later than this.
 *  - carryforward_expires_on: when the days carried over from the last cycle expire (only for types that carry forward with an expiry).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('leave_balances', (table) => {
    table.date('cycle_start');
    table.date('carryforward_expires_on');
  });
  await knex.raw('update leave_balances set cycle_start = assigned_date');
  await knex.raw('alter table leave_balances alter column cycle_start set not null');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('leave_balances', (table) => {
    table.dropColumn('cycle_start');
    table.dropColumn('carryforward_expires_on');
  });
}
