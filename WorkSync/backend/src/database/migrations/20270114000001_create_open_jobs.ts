import type { Knex } from 'knex';

/**
 * Recruitment, submodule 3: Open Jobs, the vacancies HR opens before a recruitment (hiring drive) is started for one.
 * `department_id` and `job_position_id` are SET NULL on delete (a job is kept even once its department or position is removed).
 * `code` is a short unique reference (JOB-0001 ...). A job is published only while its status is `open` (enforced by the service, not just the column).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('open_jobs', (table) => {
    table.increments('id').primary();
    table.string('title', 150).notNullable();
    table.string('code', 30).notNullable();
    table.integer('department_id').references('id').inTable('departments').onDelete('SET NULL');
    table.integer('job_position_id').references('id').inTable('job_positions').onDelete('SET NULL');
    table.integer('vacancies').notNullable().defaultTo(1);
    table.string('employment_type', 20).notNullable();
    table.string('location', 150);
    table.integer('experience_min');
    table.integer('experience_max');
    table.text('description');
    table.text('requirements');
    table.date('closing_date');
    table.string('status', 10).notNullable().defaultTo('draft');
    table.boolean('is_published').notNullable().defaultTo(false);
    table.timestamp('published_at');
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    table.index('department_id');
    table.index('job_position_id');
    table.index('status');
  });
  await knex.raw('create unique index open_jobs_code_unique on open_jobs (lower(code))');
  await knex.raw(`alter table open_jobs add constraint open_jobs_employment_type_check check (employment_type in ('full_time','part_time','contract','intern'))`);
  await knex.raw(`alter table open_jobs add constraint open_jobs_status_check check (status in ('draft','open','closed'))`);
  await knex.raw('alter table open_jobs add constraint open_jobs_vacancies_check check (vacancies >= 1)');
  await knex.raw('alter table open_jobs add constraint open_jobs_experience_check check (experience_min is null or experience_max is null or experience_max >= experience_min)');
  await knex.raw("alter table open_jobs add constraint open_jobs_published_check check (not is_published or status = 'open')");
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('open_jobs');
}
