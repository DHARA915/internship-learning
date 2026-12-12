import type { Knex } from 'knex';

/** Skill Zone: named pools of candidates kept for later roles ("Java developers", "Designers"). The name is unique ignoring capitals. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('skill_zones', (table) => {
    table.increments('id').primary();
    table.string('name', 100).notNullable();
    table.text('description');
    table.boolean('is_active').notNullable().defaultTo(true);
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw('create unique index skill_zones_name_unique on skill_zones (lower(name))');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('skill_zones');
}
