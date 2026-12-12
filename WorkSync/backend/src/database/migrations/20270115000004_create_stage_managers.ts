import type { Knex } from 'knex';

/** Recruitment → Recruitments: the employees who manage one pipeline stage — this is the "own" scope for the Recruitment Pipeline and Candidates. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('stage_managers', (table) => {
    table.increments('id').primary();
    table.integer('stage_id').notNullable().references('id').inTable('recruitment_stages').onDelete('CASCADE');
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('RESTRICT');
    table.timestamps(true, true);
    table.unique(['stage_id', 'employee_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('stage_managers');
}
