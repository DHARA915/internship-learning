import type { Knex } from 'knex';

/** Application users (login accounts). Employees will link to this later. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('users', (t) => {
    t.increments('id').primary();
    t.string('username', 50).notNullable().unique();
    t.string('email', 150).unique();
    t.string('full_name', 150).notNullable();
    t.string('password_hash', 100).notNullable();
    t.string('role', 30).notNullable().defaultTo('employee');
    t.boolean('is_active').notNullable().defaultTo(true);
    t.timestamp('last_login_at', { useTz: true });
    t.timestamps(true, true); // created_at, updated_at (timestamptz, default now())
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('users');
}
