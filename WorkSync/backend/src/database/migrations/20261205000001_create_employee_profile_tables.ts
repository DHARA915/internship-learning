import type { Knex } from 'knex';

/** Employee profile tabs: Notes, Documents and change History. All rows go with the employee (CASCADE). */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('employee_notes', (t) => {
    t.increments('id').primary();
    t.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    t.text('description').notNullable();
    t.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    t.string('created_by_name', 150);
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['employee_id', 'created_at']);
  });
  await knex.schema.createTable('employee_documents', (t) => {
    t.increments('id').primary();
    t.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    t.string('title', 150).notNullable();
    t.string('file_url', 255).notNullable();
    t.string('file_name', 255).notNullable();
    t.string('mime_type', 100).notNullable();
    t.integer('size_bytes').notNullable();
    t.integer('uploaded_by').references('id').inTable('users').onDelete('SET NULL');
    t.string('uploaded_by_name', 150);
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['employee_id', 'created_at']);
  });
  await knex.schema.createTable('employee_history', (t) => {
    t.increments('id').primary();
    t.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    t.string('model', 50).notNullable();
    t.jsonb('changes').notNullable();
    t.integer('changed_by').references('id').inTable('users').onDelete('SET NULL');
    t.string('changed_by_name', 150);
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['employee_id', 'created_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('employee_history');
  await knex.schema.dropTableIfExists('employee_documents');
  await knex.schema.dropTableIfExists('employee_notes');
}
