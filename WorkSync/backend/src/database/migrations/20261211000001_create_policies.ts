import type { Knex } from 'knex';

/** Employee → Policies & Discipline → Policies: policies, who sees them, and their attachments. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('policies', (t) => {
    t.increments('id').primary();
    t.string('title', 200).notNullable();
    t.text('body').notNullable(); // sanitized HTML from the rich-text editor
    t.boolean('is_visible_to_all').notNullable().defaultTo(true);
    t.boolean('is_published').notNullable().defaultTo(false);
    t.timestamp('published_at', { useTz: true });
    t.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    t.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamps(true, true);
  });
  await knex.raw('CREATE UNIQUE INDEX policies_title_lower_unique ON policies (lower(title))');

  // One row per audience pick: exactly one of employee, department or job position.
  await knex.schema.createTable('policy_audiences', (t) => {
    t.increments('id').primary();
    t.integer('policy_id').notNullable().references('id').inTable('policies').onDelete('CASCADE');
    t.integer('employee_id').references('id').inTable('employees').onDelete('CASCADE');
    t.integer('department_id').references('id').inTable('departments').onDelete('CASCADE');
    t.integer('job_position_id').references('id').inTable('job_positions').onDelete('CASCADE');
    for (const c of ['policy_id', 'employee_id', 'department_id', 'job_position_id']) t.index(c);
  });
  await knex.raw(`ALTER TABLE policy_audiences ADD CONSTRAINT policy_audiences_one_target
    CHECK (num_nonnulls(employee_id, department_id, job_position_id) = 1)`);
  await knex.raw(`CREATE UNIQUE INDEX policy_audiences_unique
    ON policy_audiences (policy_id, employee_id, department_id, job_position_id) NULLS NOT DISTINCT`);

  await knex.schema.createTable('policy_attachments', (t) => {
    t.increments('id').primary();
    t.integer('policy_id').notNullable().references('id').inTable('policies').onDelete('CASCADE').index();
    t.string('file_url', 500).notNullable();
    t.string('file_name', 255).notNullable();
    t.string('mime_type', 100).notNullable();
    t.integer('size_bytes').notNullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('policy_attachments');
  await knex.schema.dropTableIfExists('policy_audiences');
  await knex.schema.dropTableIfExists('policies');
}
