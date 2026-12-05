import type { Knex } from 'knex';

/** Prewritten FAQs HR can load into the FAQ tab (Actions → Load FAQs). Tags are kept as names; loading creates missing ones. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('faq_templates', (t) => {
    t.increments('id').primary();
    t.string('category', 100).notNullable();
    t.string('question', 255).notNullable();
    t.text('answer').notNullable();
    t.jsonb('tags').notNullable().defaultTo('[]');
    t.integer('sort_order').notNullable().defaultTo(0);
  });
  await knex.raw('CREATE UNIQUE INDEX faq_templates_question_lower_unique ON faq_templates (lower(category), lower(question))');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('faq_templates');
}
