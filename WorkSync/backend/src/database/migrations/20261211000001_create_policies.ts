import type { Knex } from 'knex';

/** Employee → Policies & Discipline → Policies: policies, who sees them, and their attachments. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('policies', (table) => {
    table.increments('id').primary();
    table.string('title', 200).notNullable();
    table.text('body').notNullable(); // sanitized HTML from the rich-text editor
    table.boolean('is_visible_to_all').notNullable().defaultTo(true);
    table.boolean('is_published').notNullable().defaultTo(false);
    table.timestamp('published_at', { useTz: true });
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw('CREATE UNIQUE INDEX policies_title_lower_unique ON policies (lower(title))');

  // One row per audience pick: exactly one of employee, department or job position.
  await knex.schema.createTable('policy_audiences', (table) => {
    table.increments('id').primary();
    table.integer('policy_id').notNullable().references('id').inTable('policies').onDelete('CASCADE');
    table.integer('employee_id').references('id').inTable('employees').onDelete('CASCADE');
    table.integer('department_id').references('id').inTable('departments').onDelete('CASCADE');
    table.integer('job_position_id').references('id').inTable('job_positions').onDelete('CASCADE');
    for (const column of ['policy_id', 'employee_id', 'department_id', 'job_position_id']) table.index(column);
  });
  await knex.raw(`ALTER TABLE policy_audiences ADD CONSTRAINT policy_audiences_one_target
    CHECK (num_nonnulls(employee_id, department_id, job_position_id) = 1)`);
  await knex.raw(`CREATE UNIQUE INDEX policy_audiences_unique
    ON policy_audiences (policy_id, employee_id, department_id, job_position_id) NULLS NOT DISTINCT`);

  await knex.schema.createTable('policy_attachments', (table) => {
    table.increments('id').primary();
    table.integer('policy_id').notNullable().references('id').inTable('policies').onDelete('CASCADE').index();
    table.string('file_url', 500).notNullable();
    table.string('file_name', 255).notNullable();
    table.string('mime_type', 100).notNullable();
    table.integer('size_bytes').notNullable();
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('policy_attachments');
  await knex.schema.dropTableIfExists('policy_audiences');
  await knex.schema.dropTableIfExists('policies');
}
