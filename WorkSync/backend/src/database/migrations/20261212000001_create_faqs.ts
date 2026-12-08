import type { Knex } from 'knex';

/** Employee → Policies & Discipline → FAQ: categories, questions with answers, and coloured tags. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('faq_categories', (table) => {
    table.increments('id').primary();
    table.string('title', 100).notNullable();
    table.text('description');
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw('CREATE UNIQUE INDEX faq_categories_title_lower_unique ON faq_categories (lower(title))');

  await knex.schema.createTable('faqs', (table) => {
    table.increments('id').primary();
    table.integer('category_id').notNullable().references('id').inTable('faq_categories').onDelete('CASCADE').index();
    table.string('question', 255).notNullable();
    table.text('answer').notNullable();
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw('CREATE UNIQUE INDEX faqs_question_lower_unique ON faqs (category_id, lower(question))');

  await knex.schema.createTable('faq_tags', (table) => {
    table.increments('id').primary();
    table.string('name', 50).notNullable();
    table.string('color', 7).notNullable().defaultTo('#806d8d');
    table.timestamps(true, true);
  });
  await knex.raw('CREATE UNIQUE INDEX faq_tags_name_lower_unique ON faq_tags (lower(name))');

  await knex.schema.createTable('faq_tag_links', (table) => {
    table.integer('faq_id').notNullable().references('id').inTable('faqs').onDelete('CASCADE');
    table.integer('tag_id').notNullable().references('id').inTable('faq_tags').onDelete('CASCADE').index();
    table.primary(['faq_id', 'tag_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('faq_tag_links');
  await knex.schema.dropTableIfExists('faq_tags');
  await knex.schema.dropTableIfExists('faqs');
  await knex.schema.dropTableIfExists('faq_categories');
}
