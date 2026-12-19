import type { Knex } from 'knex';

/**
 * Leave is taken in whole days: no leave type allows half days any more, and a new type starts with them off.
 * Half-day requests that already exist stay as history; the type's switch can still be turned on in Leave Types when a company wants half days.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('leave_types', (table) => {
    table.boolean('allow_half_day').notNullable().defaultTo(false).alter();
  });
  await knex('leave_types').update({ allow_half_day: false });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('leave_types', (table) => {
    table.boolean('allow_half_day').notNullable().defaultTo(true).alter();
  });
}
