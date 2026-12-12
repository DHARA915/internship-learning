import type { Knex } from 'knex';

/** Recruitment → Recruitments: a hiring drive opened for one Open Job, with its own vacancies, dates and open/closed state. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('recruitments', (table) => {
    table.increments('id').primary();
    table.integer('open_job_id').notNullable().references('id').inTable('open_jobs').onDelete('RESTRICT');
    table.string('title', 150).notNullable();
    table.text('description');
    table.integer('vacancies').notNullable().defaultTo(1);
    table.date('start_date');
    table.date('end_date');
    table.string('status', 10).notNullable().defaultTo('open');
    table.timestamp('closed_at');
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw(`alter table recruitments add constraint recruitments_vacancies_check check (vacancies >= 1)`);
  await knex.raw(`alter table recruitments add constraint recruitments_status_check check (status in ('open','closed'))`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('recruitments');
}
