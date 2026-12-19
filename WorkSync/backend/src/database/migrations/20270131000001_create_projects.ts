import type { Knex } from 'knex';

/** Project → Projects: a piece of work with a start and end date, its own status, and the people on it (`project_members`). */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('projects', (table) => {
    table.increments('id').primary();
    table.string('title', 150).notNullable();
    table.text('description');
    table.date('start_date');
    table.date('end_date');
    table.string('status', 10).notNullable().defaultTo('ongoing');
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw(`alter table projects add constraint projects_status_check check (status in ('ongoing','on_hold','completed','cancelled'))`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('projects');
}
