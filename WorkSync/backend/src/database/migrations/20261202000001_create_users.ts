import type { Knex } from 'knex';

/** Application users (login accounts). Employees will link to this later. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('users', (table) => {
    table.increments('id').primary();
    table.string('username', 50).notNullable().unique();
    table.string('email', 150).unique();
    table.string('full_name', 150).notNullable();
    table.string('password_hash', 100).notNullable();
    table.string('role', 30).notNullable().defaultTo('employee');
    table.boolean('is_active').notNullable().defaultTo(true);
    table.timestamp('last_login_at', { useTz: true });
    table.timestamps(true, true); // created_at, updated_at (timestamptz, default now())
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('users');
}
