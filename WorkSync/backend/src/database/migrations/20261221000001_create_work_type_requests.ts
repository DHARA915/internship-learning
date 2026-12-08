import type { Knex } from 'knex';

/**
 * Employee → Requests → Work Type Requests. One request moves an employee to another work type (e.g. Work From
 * Office → Work From Home) from `requested_date` until `requested_till`, or for good when permanent. Approved
 * requests change the employee's work info on their date and go back after `requested_till` (see workTypeRequest.job).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('work_type_requests', (table) => {
    table.increments('id').primary();
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE').index();
    table.integer('work_type_id').notNullable().references('id').inTable('work_types').onDelete('RESTRICT').index();
    // The employee's work type when the request was made, replaced by the actual one when applied (what they go back to).
    table.integer('previous_work_type_id').references('id').inTable('work_types').onDelete('SET NULL');
    table.date('requested_date').notNullable().index();
    table.date('requested_till');
    table.boolean('is_permanent').notNullable().defaultTo(false);
    table.string('description', 255).notNullable();
    table.string('status', 10).notNullable().defaultTo('requested').index();
    // Closed by the hourly job because nobody decided it in time.
    table.boolean('expired').notNullable().defaultTo(false);
    // Applied to work info on the requested date; reverted (temporary requests) after the till date.
    table.boolean('applied').notNullable().defaultTo(false);
    table.boolean('reverted').notNullable().defaultTo(false);
    table.integer('decided_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('decided_at');
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw(`
    alter table work_type_requests add constraint work_type_requests_status_valid check (status in ('requested', 'approved', 'canceled'));
    alter table work_type_requests add constraint work_type_requests_till_after_date check (requested_till is null or requested_till >= requested_date);
    alter table work_type_requests add constraint work_type_requests_permanent_no_till check ((is_permanent and requested_till is null) or (not is_permanent and requested_till is not null));
    alter table work_type_requests add constraint work_type_requests_description_not_blank check (length(trim(description)) > 0);
  `);

  await knex.schema.createTable('work_type_request_comments', (table) => {
    table.increments('id').primary();
    table.integer('request_id').notNullable().references('id').inTable('work_type_requests').onDelete('CASCADE').index();
    table.integer('user_id').references('id').inTable('users').onDelete('SET NULL');
    table.string('comment', 1000).notNullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });
  await knex.raw('alter table work_type_request_comments add constraint work_type_request_comments_not_blank check (length(trim(comment)) > 0)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('work_type_request_comments');
  await knex.schema.dropTableIfExists('work_type_requests');
}
