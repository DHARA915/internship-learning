import type { Knex } from 'knex';

/** Recruitment configuration: the standard stages a new recruitment starts from. `sequence` is the order and is unique. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('stage_templates', (table) => {
    table.increments('id').primary();
    table.string('name', 100).notNullable();
    table.string('stage_type', 12).notNullable();
    table.integer('sequence').notNullable().unique();
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw(`alter table stage_templates add constraint stage_templates_type_check check (stage_type in ('initial','test','interview','offer','hired','cancelled'))`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('stage_templates');
}
