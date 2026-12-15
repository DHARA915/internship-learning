import type { Knex } from 'knex';

/**
 * Candidate details beyond contact/source — gender, date of birth, a portfolio/LinkedIn link, postal address and who
 * referred them (an employee) — the fields every ATS collects on an application, matching Horilla's own Candidate model
 * (`name`, `mobile`, `gender`, `dob`, `portfolio`, `address`/`country`/`state`/`city`/`zip`, `referral`). Phone becomes
 * required, like every other contact field; existing demo rows are backfilled first so the column can go NOT NULL.
 */
export async function up(knex: Knex): Promise<void> {
  await knex('candidates').whereNull('phone').update({ phone: '0000000000' });
  await knex.schema.alterTable('candidates', (table) => {
    table.string('phone', 20).notNullable().alter();
    table.string('gender', 10);
    table.date('dob');
    table.string('portfolio_url', 200);
    table.string('address', 255);
    table.string('city', 30);
    table.string('state', 30);
    table.string('country', 30);
    table.string('zip', 30);
    table.integer('referred_by').references('id').inTable('employees').onDelete('SET NULL');
  });
  await knex.raw(`alter table candidates add constraint candidates_gender_check check (gender is null or gender in ('Male','Female','Other'))`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table candidates drop constraint if exists candidates_gender_check');
  await knex.schema.alterTable('candidates', (table) => {
    table.dropColumn('gender');
    table.dropColumn('dob');
    table.dropColumn('portfolio_url');
    table.dropColumn('address');
    table.dropColumn('city');
    table.dropColumn('state');
    table.dropColumn('country');
    table.dropColumn('zip');
    table.dropColumn('referred_by');
    table.string('phone', 20).nullable().alter();
  });
}
