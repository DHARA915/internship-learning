import type { Knex } from 'knex';

/**
 * Every field an application form needs to review a candidate becomes required (gender, date of birth, address, city, state,
 * country, zip) — only the portfolio link and "Referred By" stay optional, since not every candidate has one of those. Existing
 * rows are backfilled with a placeholder first so the columns can go NOT NULL; the demo data gets fully regenerated afterward.
 */
export async function up(knex: Knex): Promise<void> {
  await knex('candidates').whereNull('gender').update({ gender: 'Other' });
  await knex('candidates').whereNull('dob').update({ dob: '2000-01-01' });
  await knex('candidates').whereNull('address').update({ address: 'Not provided' });
  await knex('candidates').whereNull('city').update({ city: 'Not provided' });
  await knex('candidates').whereNull('state').update({ state: 'Not provided' });
  await knex('candidates').whereNull('country').update({ country: 'Not provided' });
  await knex('candidates').whereNull('zip').update({ zip: '000000' });
  await knex.schema.alterTable('candidates', (table) => {
    table.string('gender', 10).notNullable().alter();
    table.date('dob').notNullable().alter();
    table.string('address', 255).notNullable().alter();
    table.string('city', 30).notNullable().alter();
    table.string('state', 30).notNullable().alter();
    table.string('country', 30).notNullable().alter();
    table.string('zip', 30).notNullable().alter();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('candidates', (table) => {
    table.string('gender', 10).nullable().alter();
    table.date('dob').nullable().alter();
    table.string('address', 255).nullable().alter();
    table.string('city', 30).nullable().alter();
    table.string('state', 30).nullable().alter();
    table.string('country', 30).nullable().alter();
    table.string('zip', 30).nullable().alter();
  });
}
