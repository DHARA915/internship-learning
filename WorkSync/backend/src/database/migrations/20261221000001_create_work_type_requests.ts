import type { Knex } from 'knex';

/**
 * Employee → Requests → Work Type Requests. One request moves an employee to another work type (e.g. Work From
 * Office → Work From Home) from `requested_date` until `requested_till`, or for good when permanent. Approved
 * requests change the employee's work info on their date and go back after `requested_till` (see workTypeRequest.job).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('work_type_requests', (t) => {
    t.increments('id').primary();
    t.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE').index();
    t.integer('work_type_id').notNullable().references('id').inTable('work_types').onDelete('RESTRICT').index();
    // The employee's work type when the request was made, replaced by the actual one when applied (what they go back to).
    t.integer('previous_work_type_id').references('id').inTable('work_types').onDelete('SET NULL');
    t.date('requested_date').notNullable().index();
    t.date('requested_till');
    t.boolean('is_permanent').notNullable().defaultTo(false);
    t.string('description', 255).notNullable();
    t.string('status', 10).notNullable().defaultTo('requested').index();
    // Closed by the hourly job because nobody decided it in time.
    t.boolean('expired').notNullable().defaultTo(false);
    // Applied to work info on the requested date; reverted (temporary requests) after the till date.
    t.boolean('applied').notNullable().defaultTo(false);
    t.boolean('reverted').notNullable().defaultTo(false);
    t.integer('decided_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('decided_at');
    t.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    t.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamps(true, true);
  });
  await knex.raw(`
    alter table work_type_requests add constraint work_type_requests_status_valid check (status in ('requested', 'approved', 'canceled'));
    alter table work_type_requests add constraint work_type_requests_till_after_date check (requested_till is null or requested_till >= requested_date);
    alter table work_type_requests add constraint work_type_requests_permanent_no_till check ((is_permanent and requested_till is null) or (not is_permanent and requested_till is not null));
    alter table work_type_requests add constraint work_type_requests_description_not_blank check (length(trim(description)) > 0);
  `);

  await knex.schema.createTable('work_type_request_comments', (t) => {
    t.increments('id').primary();
    t.integer('request_id').notNullable().references('id').inTable('work_type_requests').onDelete('CASCADE').index();
    t.integer('user_id').references('id').inTable('users').onDelete('SET NULL');
    t.string('comment', 1000).notNullable();
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });
  await knex.raw('alter table work_type_request_comments add constraint work_type_request_comments_not_blank check (length(trim(comment)) > 0)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('work_type_request_comments');
  await knex.schema.dropTableIfExists('work_type_requests');
}
