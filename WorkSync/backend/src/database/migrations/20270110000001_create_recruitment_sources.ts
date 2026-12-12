import type { Knex } from 'knex';

/** Recruitment configuration: where candidates come from (LinkedIn, referral ...). The name is unique ignoring capitals; inactive sources stay for history but are not offered for new candidates. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('recruitment_sources', (table) => {
    table.increments('id').primary();
    table.string('name', 100).notNullable();
    table.boolean('is_active').notNullable().defaultTo(true);
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw('create unique index recruitment_sources_name_unique on recruitment_sources (lower(name))');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('recruitment_sources');
}
