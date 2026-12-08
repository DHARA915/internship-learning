import type { Knex } from 'knex';

/** Prewritten FAQs HR can load into the FAQ tab (Actions → Load FAQs). Tags are kept as names; loading creates missing ones. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('faq_templates', (table) => {
    table.increments('id').primary();
    table.string('category', 100).notNullable();
    table.string('question', 255).notNullable();
    table.text('answer').notNullable();
    table.jsonb('tags').notNullable().defaultTo('[]');
    table.integer('sort_order').notNullable().defaultTo(0);
  });
  await knex.raw('CREATE UNIQUE INDEX faq_templates_question_lower_unique ON faq_templates (lower(category), lower(question))');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('faq_templates');
}
