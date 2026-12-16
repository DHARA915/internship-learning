import type { Knex } from 'knex';

/**
 * Where a candidate came from and who referred them. `applied_via` is `public` (the careers page, nobody logged in) or `manual` (HR added them): the
 * careers page's data is the applicant's own, so HR cannot edit it, and only the HR user who added a manual candidate edits that one. Existing rows with no
 * creator were careers-page applications. `referral_name` is the free-text referral a careers applicant can give (HR picks an employee in `referred_by` instead).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('candidates', (table) => {
    table.string('applied_via', 10).notNullable().defaultTo('manual');
    table.string('referral_name', 150);
  });
  await knex('candidates').whereNull('created_by').update({ applied_via: 'public' });
  await knex.raw(`alter table candidates add constraint candidates_applied_via_check check (applied_via in ('public','manual'))`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table candidates drop constraint if exists candidates_applied_via_check');
  await knex.schema.alterTable('candidates', (table) => {
    table.dropColumn('referral_name');
    table.dropColumn('applied_via');
  });
}
