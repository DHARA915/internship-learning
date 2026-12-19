import type { Knex } from 'knex';

/** Project → Timesheets: hours an employee logged against one of a project's tasks, on one date. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('timesheets', (table) => {
    table.increments('id').primary();
    table.integer('task_id').notNullable().references('id').inTable('tasks').onDelete('CASCADE');
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('RESTRICT');
    table.date('date').notNullable();
    table.decimal('hours', 4, 2).notNullable();
    table.text('note');
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw(`alter table timesheets add constraint timesheets_hours_check check (hours > 0 and hours <= 24)`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('timesheets');
}
