import type { Knex } from 'knex';

/** Recruitment → Candidates: free-text notes HR keeps on a candidate (interview impressions, follow-ups). */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('candidate_notes', (table) => {
    table.increments('id').primary();
    table.integer('candidate_id').notNullable().references('id').inTable('candidates').onDelete('CASCADE');
    table.text('description').notNullable();
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('candidate_notes');
}
