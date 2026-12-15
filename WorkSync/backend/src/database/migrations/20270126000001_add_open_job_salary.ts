import type { Knex } from 'knex';

/** Open Jobs: an optional salary range, shown on the careers page and offered as a filter there. Both ends are optional, like experience. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('open_jobs', (table) => {
    table.integer('salary_min');
    table.integer('salary_max');
  });
  await knex.raw('alter table open_jobs add constraint open_jobs_salary_check check (salary_min is null or salary_max is null or salary_max >= salary_min)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('open_jobs', (table) => {
    table.dropColumn('salary_min');
    table.dropColumn('salary_max');
  });
}
