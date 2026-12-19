import type { Knex } from 'knex';

/** Project → Milestones: a dated checkpoint inside a project, marked pending, achieved or missed. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('milestones', (table) => {
    table.increments('id').primary();
    table.integer('project_id').notNullable().references('id').inTable('projects').onDelete('CASCADE');
    table.string('title', 150).notNullable();
    table.text('description');
    table.date('due_date');
    table.string('status', 10).notNullable().defaultTo('pending');
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw(`alter table milestones add constraint milestones_status_check check (status in ('pending','achieved','missed'))`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('milestones');
}
