import type { Knex } from 'knex';

/** Marks pending shift requests the hourly job closed because nobody decided them in time (shown as "Expired"). */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('shift_requests', (table) => table.boolean('expired').notNullable().defaultTo(false));
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('shift_requests', (table) => table.dropColumn('expired'));
}
