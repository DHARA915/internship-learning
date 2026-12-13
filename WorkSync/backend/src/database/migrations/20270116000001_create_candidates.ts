import type { Knex } from 'knex';

/** Recruitment → Candidates: a person who applied for one recruitment (hiring drive). Starts in the recruitment's initial stage; moving between stages is Step 6 (Pipeline board). */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('candidates', (table) => {
    table.increments('id').primary();
    table.integer('recruitment_id').notNullable().references('id').inTable('recruitments').onDelete('RESTRICT');
    table.integer('stage_id').notNullable().references('id').inTable('recruitment_stages').onDelete('RESTRICT');
    table.string('name', 150).notNullable();
    table.string('email', 150).notNullable();
    table.string('phone', 20);
    table.integer('source_id').references('id').inTable('recruitment_sources').onDelete('SET NULL');
    table.string('resume_url', 255).notNullable();
    table.text('cover_note');
    table.string('status', 15).notNullable().defaultTo('applied');
    table.integer('rejection_reason_id').references('id').inTable('rejection_reasons').onDelete('SET NULL');
    table.timestamp('hired_at');
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    table.unique(['recruitment_id', 'email']);
  });
  await knex.raw(`alter table candidates add constraint candidates_status_check check (status in ('applied','in_progress','hired','rejected','withdrawn'))`);
  await knex.raw(`alter table candidates add constraint candidates_rejection_check check ((status = 'rejected') = (rejection_reason_id is not null))`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('candidates');
}
