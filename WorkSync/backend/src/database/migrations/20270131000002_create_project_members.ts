import type { Knex } from 'knex';

/** Project → Projects: the employees on a project, each either its manager (edits the project and its members) or a plain member. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('project_members', (table) => {
    table.increments('id').primary();
    table.integer('project_id').notNullable().references('id').inTable('projects').onDelete('CASCADE');
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('RESTRICT');
    table.string('role', 10).notNullable().defaultTo('member');
    table.timestamps(true, true);
    table.unique(['project_id', 'employee_id']);
  });
  await knex.raw(`alter table project_members add constraint project_members_role_check check (role in ('manager','member'))`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('project_members');
}
