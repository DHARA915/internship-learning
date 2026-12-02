import type { Knex } from 'knex';

/** Profile photo path (e.g. /uploads/employees/<uuid>.jpg). */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('employees', (t) => { t.string('photo_url', 255); });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('employees', (t) => { t.dropColumn('photo_url'); });
}
