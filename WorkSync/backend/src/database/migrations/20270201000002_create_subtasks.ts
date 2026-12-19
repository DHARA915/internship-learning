import type { Knex } from 'knex';

/** Project → Tasks: a task's own checklist of small steps, each either done or not. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('subtasks', (table) => {
    table.increments('id').primary();
    table.integer('task_id').notNullable().references('id').inTable('tasks').onDelete('CASCADE');
    table.string('title', 150).notNullable();
    table.boolean('is_done').notNullable().defaultTo(false);
    table.timestamps(true, true);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('subtasks');
}
