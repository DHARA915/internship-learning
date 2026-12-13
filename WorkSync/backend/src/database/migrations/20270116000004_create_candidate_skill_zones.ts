import type { Knex } from 'knex';

/** Recruitment → Candidates / Skill Zone: a candidate kept in a pool for later roles (e.g. a strong applicant who wasn't hired this time). */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('candidate_skill_zones', (table) => {
    table.increments('id').primary();
    table.integer('candidate_id').notNullable().references('id').inTable('candidates').onDelete('CASCADE');
    table.integer('skill_zone_id').notNullable().references('id').inTable('skill_zones').onDelete('RESTRICT');
    table.text('reason');
    table.integer('added_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('added_on').notNullable().defaultTo(knex.fn.now());
    table.unique(['candidate_id', 'skill_zone_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('candidate_skill_zones');
}
