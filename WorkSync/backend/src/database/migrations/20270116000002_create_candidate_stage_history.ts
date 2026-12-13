import type { Knex } from 'knex';

/** Recruitment → Candidates: every stage a candidate has been in, for the pipeline timeline (Step 6 reads this; Step 5 only writes the initial row). */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('candidate_stage_history', (table) => {
    table.increments('id').primary();
    table.integer('candidate_id').notNullable().references('id').inTable('candidates').onDelete('CASCADE');
    table.integer('stage_id').notNullable().references('id').inTable('recruitment_stages').onDelete('RESTRICT');
    table.integer('moved_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('moved_at').notNullable().defaultTo(knex.fn.now());
  });
  await knex.schema.alterTable('candidate_stage_history', (table) => {
    table.index(['candidate_id', 'moved_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('candidate_stage_history');
}
