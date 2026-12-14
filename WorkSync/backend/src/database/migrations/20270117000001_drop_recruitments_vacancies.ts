import type { Knex } from 'knex';

/**
 * A recruitment is the one-and-only hiring process for its job (one recruitment per job, ever), so its vacancy count was
 * never anything but the job's own `vacancies` duplicated onto a second row — the two could drift apart with nothing
 * keeping them in step. The job's `vacancies` is now the single source of truth; the recruitment reads it through the join.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table recruitments drop constraint if exists recruitments_vacancies_check');
  await knex.schema.alterTable('recruitments', (table) => {
    table.dropColumn('vacancies');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('recruitments', (table) => {
    table.integer('vacancies').notNullable().defaultTo(1);
  });
  await knex.raw('alter table recruitments add constraint recruitments_vacancies_check check (vacancies >= 1)');
}
