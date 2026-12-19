import type { Knex } from 'knex';

/** Project → Tasks: one piece of work inside a project, with a status (fixed board columns), priority, a single assignee and an optional due date. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('tasks', (table) => {
    table.increments('id').primary();
    table.integer('project_id').notNullable().references('id').inTable('projects').onDelete('CASCADE');
    table.string('title', 150).notNullable();
    table.text('description');
    table.string('status', 12).notNullable().defaultTo('todo');
    table.string('priority', 6).notNullable().defaultTo('medium');
    table.integer('assignee_id').references('id').inTable('employees').onDelete('SET NULL');
    table.date('due_date');
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw(`alter table tasks add constraint tasks_status_check check (status in ('todo','in_progress','review','done'))`);
  await knex.raw(`alter table tasks add constraint tasks_priority_check check (priority in ('low','medium','high'))`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('tasks');
}
