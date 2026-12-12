import type { Knex } from 'knex';

/** Recruitment → Recruitments: the employees who manage one recruitment as a whole (not tied to a single stage). */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('recruitment_managers', (table) => {
    table.increments('id').primary();
    table.integer('recruitment_id').notNullable().references('id').inTable('recruitments').onDelete('CASCADE');
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('RESTRICT');
    table.timestamps(true, true);
    table.unique(['recruitment_id', 'employee_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('recruitment_managers');
}
