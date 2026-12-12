import type { Knex } from 'knex';

/** Recruitment → Recruitments: the pipeline stages of one recruitment, in order. `sequence` is unique per recruitment; the service keeps the first stage `initial` and the last `hired`. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('recruitment_stages', (table) => {
    table.increments('id').primary();
    table.integer('recruitment_id').notNullable().references('id').inTable('recruitments').onDelete('CASCADE');
    table.string('name', 100).notNullable();
    table.string('stage_type', 12).notNullable();
    table.integer('sequence').notNullable();
    table.timestamps(true, true);
    table.unique(['recruitment_id', 'sequence']);
  });
  await knex.raw(`alter table recruitment_stages add constraint recruitment_stages_type_check check (stage_type in ('initial','test','interview','offer','hired','cancelled'))`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('recruitment_stages');
}
