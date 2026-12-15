import type { Knex } from 'knex';

/**
 * A recruitment's application deadline was a second, independent date next to its Open Job's own `closing_date` — the two
 * could show different dates for the same thing and neither one did anything once it passed. The job's `closing_date` is
 * now the single deadline (the recruitment reads it through the join); a scheduled job (`recruitment.autoClose.job.ts`)
 * closes a job automatically once its closing date has passed, which also auto-closes its recruitment.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('recruitments', (table) => {
    table.dropColumn('end_date');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('recruitments', (table) => {
    table.date('end_date');
  });
}
