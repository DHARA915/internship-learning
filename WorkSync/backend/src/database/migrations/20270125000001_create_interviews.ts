import type { Knex } from 'knex';

/** Recruitment → Interviews: a scheduled interview for a candidate, with a panel of employees who take it and (after it happens) their rating and feedback. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('interviews', (table) => {
    table.increments('id').primary();
    table.integer('candidate_id').notNullable().references('id').inTable('candidates').onDelete('CASCADE');
    table.timestamp('scheduled_at').notNullable();
    table.string('mode', 10).notNullable();
    table.string('location', 255);
    table.string('status', 10).notNullable().defaultTo('scheduled');
    table.smallint('rating');
    table.text('feedback');
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw(`alter table interviews add constraint interviews_mode_check check (mode in ('in_person','phone','video'))`);
  await knex.raw(`alter table interviews add constraint interviews_status_check check (status in ('scheduled','completed','cancelled'))`);
  await knex.raw(`alter table interviews add constraint interviews_rating_check check (rating is null or rating between 1 and 5)`);

  await knex.schema.createTable('interview_panelists', (table) => {
    table.increments('id').primary();
    table.integer('interview_id').notNullable().references('id').inTable('interviews').onDelete('CASCADE');
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('RESTRICT');
    table.unique(['interview_id', 'employee_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('interview_panelists');
  await knex.schema.dropTableIfExists('interviews');
}
