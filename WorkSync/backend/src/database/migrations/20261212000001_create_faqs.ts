import type { Knex } from 'knex';

/** Employee → Policies & Discipline → FAQ: categories, questions with answers, and coloured tags. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('faq_categories', (t) => {
    t.increments('id').primary();
    t.string('title', 100).notNullable();
    t.text('description');
    t.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamps(true, true);
  });
  await knex.raw('CREATE UNIQUE INDEX faq_categories_title_lower_unique ON faq_categories (lower(title))');

  await knex.schema.createTable('faqs', (t) => {
    t.increments('id').primary();
    t.integer('category_id').notNullable().references('id').inTable('faq_categories').onDelete('CASCADE').index();
    t.string('question', 255).notNullable();
    t.text('answer').notNullable();
    t.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    t.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamps(true, true);
  });
  await knex.raw('CREATE UNIQUE INDEX faqs_question_lower_unique ON faqs (category_id, lower(question))');

  await knex.schema.createTable('faq_tags', (t) => {
    t.increments('id').primary();
    t.string('name', 50).notNullable();
    t.string('color', 7).notNullable().defaultTo('#806d8d');
    t.timestamps(true, true);
  });
  await knex.raw('CREATE UNIQUE INDEX faq_tags_name_lower_unique ON faq_tags (lower(name))');

  await knex.schema.createTable('faq_tag_links', (t) => {
    t.integer('faq_id').notNullable().references('id').inTable('faqs').onDelete('CASCADE');
    t.integer('tag_id').notNullable().references('id').inTable('faq_tags').onDelete('CASCADE').index();
    t.primary(['faq_id', 'tag_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('faq_tag_links');
  await knex.schema.dropTableIfExists('faq_tags');
  await knex.schema.dropTableIfExists('faqs');
  await knex.schema.dropTableIfExists('faq_categories');
}
