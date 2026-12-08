import type { Knex } from 'knex';

/** Employee profile tabs: Notes, Documents and change History. All rows go with the employee (CASCADE). */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('employee_notes', (table) => {
    table.increments('id').primary();
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    table.text('description').notNullable();
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.string('created_by_name', 150);
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(['employee_id', 'created_at']);
  });
  await knex.schema.createTable('employee_documents', (table) => {
    table.increments('id').primary();
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    table.string('title', 150).notNullable();
    table.string('file_url', 255).notNullable();
    table.string('file_name', 255).notNullable();
    table.string('mime_type', 100).notNullable();
    table.integer('size_bytes').notNullable();
    table.integer('uploaded_by').references('id').inTable('users').onDelete('SET NULL');
    table.string('uploaded_by_name', 150);
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(['employee_id', 'created_at']);
  });
  await knex.schema.createTable('employee_history', (table) => {
    table.increments('id').primary();
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    table.string('model', 50).notNullable();
    table.jsonb('changes').notNullable();
    table.integer('changed_by').references('id').inTable('users').onDelete('SET NULL');
    table.string('changed_by_name', 150);
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(['employee_id', 'created_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('employee_history');
  await knex.schema.dropTableIfExists('employee_documents');
  await knex.schema.dropTableIfExists('employee_notes');
}
